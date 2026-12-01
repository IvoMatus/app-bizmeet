import { useAuth } from '@clerk/expo';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useCallback, useEffect } from 'react';
import { Platform } from 'react-native';

import { useActiveCompany } from '@/hooks/use-active-company';
import { useAuthToken } from '@/hooks/use-auth-token';
import { registerPushToken, unregisterPushToken } from '@/utils/api';

/** `data` que manda el API (ExpoPushMessageNotifier) con cada mensaje nuevo. */
type PushData = { type?: string; conversationId?: string; companyId?: string };

// La conversación en pantalla (la fija conversacion.tsx mientras está enfocada): su push no se
// muestra en primer plano — el polling de esa pantalla ya trae el mensaje.
let openConversationId: string | null = null;
export function setOpenConversation(id: string | null) {
  openConversationId = id;
}

Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    const show = (notification.request.content.data as PushData | undefined)?.conversationId !== openConversationId;
    return { shouldShowBanner: show, shouldShowList: show, shouldPlaySound: show, shouldSetBadge: false };
  },
});

// El tap que abrió la app en frío llega por getLastNotificationResponse y puede volver a llegar
// por el listener: se navega una sola vez por notificación.
let handledNotificationId: string | null = null;

// El token que este dispositivo dejó registrado en el API (lo quita useSignOut). Se vuelve a
// fijar en cada arranque: el registro corre siempre al montar las tabs.
let registeredPushToken: string | null = null;

/**
 * Push de mensajes: registra el Expo push token del dispositivo en el API y, al tocar un push de
 * mensaje (en caliente o en frío), abre la conversación. Monta en las tabs (app-tabs.tsx): todo
 * camino con sesión y perfil termina ahí, también el fin del registro (step-4 → `/`), así que no
 * hace falta dispararlo además desde el registro.
 * ponytail: registra en cada arranque (PATCH idempotente) y no escucha addPushTokenListener —
 * el Expo push token casi nunca rota; sumarlo si el backend empieza a ver tokens muertos.
 */
export function usePushNotifications() {
  const { userId } = useAuth();
  const getToken = useAuthToken();
  const { setActiveCompanyId } = useActiveCompany();

  useEffect(() => {
    if (!userId) return;
    (async () => {
      // El canal tiene que existir antes del permiso: en Android 13+ el diálogo sale al crear el primero.
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('default', {
          name: 'Mensajes',
          importance: Notifications.AndroidImportance.HIGH,
        });
      }
      let { granted } = await Notifications.getPermissionsAsync();
      if (!granted) ({ granted } = await Notifications.requestPermissionsAsync());
      if (!granted) return;
      // projectId: lo toma solo de app.json (extra.eas.projectId).
      const { data: pushToken } = await Notifications.getExpoPushTokenAsync();
      const token = await getToken();
      if (!token) return;
      await registerPushToken(userId, pushToken, token);
      registeredPushToken = pushToken;
    })().catch((e: unknown) => {
      // Sin push no se rompe nada: los mensajes igual llegan por polling. Típico en dev: falta
      // google-services.json (FCM) en el build de Android, o el perfil todavía no existe (404).
      console.warn('[push] no se pudo registrar el token', e);
    });
  }, [userId, getToken]);

  useEffect(() => {
    function open(response: Notifications.NotificationResponse) {
      const { identifier, content } = response.notification.request;
      if (identifier === handledNotificationId) return;
      handledNotificationId = identifier;
      Notifications.clearLastNotificationResponse();
      const data = content.data as PushData | undefined;
      if (data?.type !== 'message' || !data.conversationId || data.conversationId === openConversationId) return;
      // La conversación es de la empresa del destinatario: si no es la activa, sus mensajes no cargan.
      if (data.companyId) setActiveCompanyId(data.companyId);
      // Vive solo en el Stack de Mensajes: igual que "Contactar", cambia a esa pestaña. `withAnchor`:
      // la bandeja queda debajo aunque Mensajes no se haya abierto (en frío "atrás" iba a Inicio).
      router.push({ pathname: '/conversacion/[id]', params: { id: data.conversationId } }, { withAnchor: true });
    }
    const last = Notifications.getLastNotificationResponse();
    if (last) open(last);
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, [setActiveCompanyId]);
}

/**
 * Cerrar sesión desde la app: antes del signOut de Clerk (el DELETE necesita su Bearer) quita del
 * API el token de este dispositivo, para que no le sigan llegando los mensajes de esta cuenta. Si
 * falla (sin red, etc.) solo avisa y cierra la sesión igual.
 * ponytail: el sign-out forzado por 401 (use-auth-token.ts) no pasa por acá — el Bearer ya fue
 * rechazado; el token queda hasta el próximo login en el dispositivo (el PATCH se lo saca a la
 * cuenta anterior).
 */
export function useSignOut() {
  const { signOut, userId } = useAuth();
  const getToken = useAuthToken();
  return useCallback(async () => {
    // Sin limpiar registeredPushToken: el DELETE es idempotente y el próximo login lo pisa. Ponerlo
    // en null acá mandaba `pushToken: null` — el React Compiler lee la variable del módulo en vez
    // de la copia local (visto en el emulador: 400 del API).
    const pushToken = registeredPushToken;
    if (pushToken && userId) {
      try {
        const token = await getToken();
        if (token) await unregisterPushToken(userId, pushToken, token);
      } catch (e) {
        console.warn('[push] no se pudo quitar el token al cerrar sesión', e);
      }
    }
    await signOut();
  }, [signOut, userId, getToken]);
}
