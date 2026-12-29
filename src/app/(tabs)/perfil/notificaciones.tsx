import { useFocusEffect, useLocalSearchParams, useNavigation } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useAuthToken } from '@/hooks/use-auth-token';

import { useUnreadNotifications } from '@/components/notifications/unread-notifications';

import { toAppNotification, unreadCount, type AppNotification } from '@/components/notifications/notifications-data';
import { NotificationCard } from '@/components/notifications/notifications-sections';
import { ProfileTabs } from '@/components/profile/profile-chrome';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { fetchNotifications, markNotificationsRead } from '@/utils/api';

/** "Centro de Notificaciones B2B" (T2.5, Figma 2046:558 claro / 2046:2 oscuro) — tab hermana de
 * Perfil/Invitaciones/Pago dentro del mismo stack/header compartido (ver perfil/_layout.tsx).
 *
 * Alcance: solo feed in-app (invitaciones, pagos, cambios de rol/equipo). Push/correo y sus
 * settings son Fase 2, explícitamente fuera de alcance acá. El feed arranca desde que se creó
 * el endpoint — no hay eventos históricos. Al abrir la vista se marcan todas como leídas (POST
 * /notifications/read) y el badge se actualiza con la respuesta; la lista ya cargada conserva sus
 * marcas de "no leída" para que se vea qué era nuevo.
 *
 * La lista se recarga al volver a la pantalla y al traer la app del segundo plano, sin vaciar lo que
 * ya se ve ni perder el scroll. Sin polling: con la pantalla abierta no aparecen avisos nuevos solos.
 */
export default function NotificacionesScreen() {
  const theme = useTheme();
  const getToken = useAuthToken();
  const { setUnread } = useUnreadNotifications();
  const navigation = useNavigation();
  // Pestaña desde la que se tocó la campana (ver ProfileTopBar); sin ella, "atrás" queda en Perfil.
  const { desde } = useLocalSearchParams<{ desde?: string }>();
  const [notifications, setNotifications] = useState<AppNotification[] | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  // Cuántas hay en pantalla: al recargar se vuelven a pedir todas, no solo la primera página.
  const shown = useRef(0);
  // Solo vale la última carga: una recarga descarta el "Cargar más" que estuviera en curso.
  const lastLoad = useRef(0);
  const reloading = useRef(false);

  const load = useCallback(
    (cursor?: string) => {
      const current = ++lastLoad.current;
      reloading.current = !cursor;
      getToken()
        .then(async (token) => {
          if (!token) throw new Error('No se pudo obtener la sesión.');
          let page = await fetchNotifications(token, { cursor });
          let items = page.items;
          while (!cursor && page.nextCursor && items.length < shown.current) {
            page = await fetchNotifications(token, { cursor: page.nextCursor });
            items = [...items, ...page.items];
          }
          if (current !== lastLoad.current) return;
          const mapped = items.map(toAppNotification);
          shown.current = cursor ? shown.current + mapped.length : mapped.length;
          setNotifications((prev) => (cursor ? [...(prev ?? []), ...mapped] : mapped));
          setNextCursor(page.nextCursor);
          setError(null);
          // Primera página ya visible: marcar todo como leído y bajar el badge. Si falla, el badge
          // queda como estaba (no rompe la vista).
          if (!cursor) markNotificationsRead(token).then(setUnread).catch(() => {});
        })
        .catch((e: Error) => current === lastLoad.current && setError(e.message))
        .finally(() => {
          if (current !== lastLoad.current) return;
          reloading.current = false;
          setLoadingMore(false);
        });
    },
    [getToken, setUnread],
  );

  // Al abrir, al volver (también por la barra de pestañas) y al traer la app del segundo plano. Solo
  // con la pantalla a la vista: cargar marca todo como leído.
  useFocusEffect(
    useCallback(() => {
      load();
      const sub = AppState.addEventListener('change', (state) => state === 'active' && load());
      return () => sub.remove();
    }, [load]),
  );

  useEffect(
    () =>
      navigation.addListener('beforeRemove', (e) => {
        // Solo "atrás" (botón o gesto): tocar la pestaña Perfil (POP_TO_TOP) sí va a Mi Perfil.
        if (desde && ['GO_BACK', 'POP'].includes(e.data.action.type)) navigation.getParent()?.navigate(desde);
      }),
    [navigation, desde],
  );

  const handleLoadMore = () => {
    // Durante una recarga no: el cursor puede cambiar.
    if (!nextCursor || loadingMore || reloading.current) return;
    setLoadingMore(true);
    load(nextCursor);
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.screenBackground }]}>
      <ProfileTabs activeKey="notif" />

      {error && !notifications && (
        <Pressable onPress={() => load()} style={styles.center}>
          <ThemedText style={{ color: theme.textMuted, textAlign: 'center' }}>{error} Toca para reintentar.</ThemedText>
        </Pressable>
      )}

      {!notifications && !error && <ActivityIndicator color={theme.accent} style={styles.loading} />}

      {notifications && (
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.titleBlock}>
            <ThemedText type="small" style={[styles.eyebrow, { color: theme.eyebrow }]}>
              ACTIVIDAD DE LA CUENTA
            </ThemedText>
            <ThemedText type="subtitle" themeColor="textPrimary">
              Centro de <ThemedText type="subtitle" themeColor="accent">Notificaciones</ThemedText>
            </ThemedText>
            <ThemedText type="small" themeColor="textMuted">
              Invitaciones, pagos y cambios de rol dentro de tus empresas, en un solo lugar.
            </ThemedText>
            {notifications.length > 0 && (
              <View style={[styles.counterBadge, { backgroundColor: theme.accentSoft }]}>
                <ThemedText type="smallBold" themeColor="accent">
                  {unreadCount(notifications)} SIN LEER
                </ThemedText>
              </View>
            )}
          </View>

          {notifications.length === 0 ? (
            <ThemedText type="small" themeColor="textMuted" style={styles.emptyText}>
              No tienes notificaciones por el momento.
            </ThemedText>
          ) : (
            notifications.map((notification) => <NotificationCard key={notification.id} notification={notification} />)
          )}

          {nextCursor && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cargar más notificaciones"
              onPress={handleLoadMore}
              disabled={loadingMore}
              style={({ pressed }) => [styles.loadMoreButton, { borderColor: theme.accent, opacity: pressed || loadingMore ? 0.7 : 1 }]}>
              {loadingMore ? (
                <ActivityIndicator color={theme.accent} />
              ) : (
                <ThemedText type="smallBold" themeColor="accent">
                  Cargar más
                </ThemedText>
              )}
            </Pressable>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.four },
  loading: { marginTop: Spacing.four },
  content: { padding: Spacing.three, gap: Spacing.three },
  titleBlock: { gap: Spacing.one, marginBottom: Spacing.two },
  eyebrow: { fontSize: 11, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase' },
  counterBadge: { alignSelf: 'flex-start', paddingHorizontal: Spacing.two, paddingVertical: Spacing.half + 2, borderRadius: 9999, marginTop: Spacing.two },
  emptyText: { textAlign: 'center', paddingVertical: Spacing.four },
  loadMoreButton: { height: 44, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
