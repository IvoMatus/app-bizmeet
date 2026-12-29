import { useAuth } from '@clerk/expo';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { useAuthToken } from '@/hooks/use-auth-token';

import { fetchUnreadNotificationsCount } from '@/utils/api';

type UnreadNotifications = { unread: number; setUnread: (unread: number) => void };

const UnreadNotificationsContext = createContext<UnreadNotifications>({ unread: 0, setUnread: () => {} });

/**
 * Badge de la campana (GET /notifications/unread-count), compartido por los topbars de Tabs y de
 * Perfil y por la vista Notificaciones, que lo actualiza con la respuesta de POST /notifications/read.
 * Se pide al iniciar sesión, al abrir Notificaciones y cada vez que la app vuelve a primer plano.
 * ponytail: sin polling ni push — con la app abierta no se entera de notificaciones nuevas hasta
 * salir y volver; sumar push (expo-notifications ya está) si hace falta en vivo.
 */
export function UnreadNotificationsProvider({ children }: { children: ReactNode }) {
  const getToken = useAuthToken();
  const { userId } = useAuth();
  const [unread, setUnread] = useState(0);
  // Cuenta los valores que puso Notificaciones: una consulta que salió antes de marcar todo como
  // leído y responde después no vuelve a prender el badge.
  const updates = useRef(0);
  const updateUnread = useCallback((count: number) => {
    updates.current++;
    setUnread(count);
  }, []);

  useEffect(() => {
    if (!userId) return;
    // `stale`: una respuesta que llega después de cerrar sesión o cambiar de cuenta no pisa el badge.
    let stale = false;
    const refresh = () => {
      const started = updates.current;
      return getToken()
        .then((token) => (token ? fetchUnreadNotificationsCount(token) : 0))
        .then((count) => !stale && started === updates.current && setUnread(count))
        .catch(() => {
          // Sin badge si falla: no bloquea nada.
        });
    };
    refresh();
    const sub = AppState.addEventListener('change', (state) => state === 'active' && refresh());
    return () => {
      stale = true;
      sub.remove();
    };
  }, [userId, getToken]);

  // Sin sesión no hay badge (evita mostrar el de la cuenta anterior hasta que llegue el nuevo).
  return (
    <UnreadNotificationsContext.Provider value={{ unread: userId ? unread : 0, setUnread: updateUnread }}>
      {children}
    </UnreadNotificationsContext.Provider>
  );
}

export function useUnreadNotifications() {
  return useContext(UnreadNotificationsContext);
}
