import { Stack } from 'expo-router';
import { useState } from 'react';

import { CompanySwitcherSheet } from '@/components/company/company-switcher-sheet';
import { PendingPaymentBanner } from '@/components/company/pending-payment-banner';
import { useUnreadNotifications } from '@/components/notifications/unread-notifications';
import { ProfileTopBar } from '@/components/profile/profile-chrome';
import { useActiveCompany } from '@/hooks/use-active-company';
import { useProfileAvatar } from '@/hooks/use-profile-avatar';

/**
 * Header de la pantalla raíz de una pestaña: topbar compartido + aviso de pago pendiente de la
 * empresa activa. El subtítulo es el nombre de la empresa activa y es tocable: abre el selector
 * (T2.5). Sin empresas (o mientras cargan) es el `title` de la ruta, sin tocar.
 */
export function TabHeader({ title }: { title?: string }) {
  const avatar = useProfileAvatar();
  const { unread } = useUnreadNotifications();
  const { active } = useActiveCompany();
  const [switcherOpen, setSwitcherOpen] = useState(false);

  return (
    <>
      <ProfileTopBar
        avatar={avatar}
        hasUnread={unread > 0}
        subtitle={active?.company.name ?? title}
        onPressSubtitle={active ? () => setSwitcherOpen(true) : undefined}
      />
      <PendingPaymentBanner />
      <CompanySwitcherSheet visible={switcherOpen} onClose={() => setSwitcherOpen(false)} />
    </>
  );
}

/**
 * Stack propio de una pestaña ((home), (company), (network), (benefits)): solo la pantalla raíz lleva el
 * TabHeader; las hijas traen su propio header (volver + título) y se apilan con el mismo push
 * opaco que el resto de la app. La barra inferior vive en el Tabs de arriba (app-tabs.tsx), así
 * que queda fija mientras las pantallas del Stack entran y salen.
 */
export function TabStack({ root, title }: { root: string; title: string }) {
  return (
    <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen
        name={root}
        options={{ title, headerShown: true, header: ({ options }) => <TabHeader title={options.title} /> }}
      />
    </Stack>
  );
}
