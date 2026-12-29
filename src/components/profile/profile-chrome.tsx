import { SymbolView } from 'expo-symbols';
import { router, useSegments, type Href } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useMemo } from 'react';

import { useUnreadNotifications } from '@/components/notifications/unread-notifications';
import { ThemedText } from '@/components/themed-text';
import { ProfileIcon, type ProfileIconName } from '@/components/profile/profile-icons';
import { PersonAvatar } from '@/components/ui/avatar';
import { PAGOS_HABILITADOS } from '@/constants/features';
import { Spacing } from '@/constants/theme';
import { useActiveCompany } from '@/hooks/use-active-company';
import { useTheme } from '@/hooks/use-theme';

type ProfileChromeProps = {
  /** URL de la foto, o null para la silueta genérica. */
  avatar: string | null;
  hasUnread: boolean;
  /** Subtítulo bajo "BizAInet": la empresa activa o, sin empresa, el título de la pantalla. */
  subtitle?: string;
  /** Si se pasa, el subtítulo se vuelve tocable (abre el selector de empresa activa, T2.5). */
  onPressSubtitle?: () => void;
};

/** Header fijo compartido: marca BizAInet (+ PRO), subtítulo, notificaciones y avatar. */
export function ProfileTopBar({ avatar, hasUnread, subtitle = 'Mi Perfil', onPressSubtitle }: ProfileChromeProps) {
  const theme = useTheme();
  // PRO (criterio del usuario, 2026-12-23): empresa activa Partner, o Premium con el plan vigente
  // (ACTIVA; PENDIENTE_PAGO = impago, BLOQUEADA = no vigente). Sin empresa, Club, Red Privada,
  // Emprendimiento y Empresa no lo llevan.
  const company = useActiveCompany().active?.company;
  const isPro = company?.tipo === 'PARTNER' || (company?.plan === 'PREMIUM' && company.estado === 'ACTIVA');
  // Inset por hook y no con <SafeAreaView> nativo: cada pantalla raíz monta su propia instancia
  // de este header, y el nativo mide el inset recién después de montarse — el primer frame salía
  // con 0 y la barra saltaba hacia abajo (pestañeo en la primera visita a cada pestaña).
  const insets = useSafeAreaInsets();
  const segments: string[] = useSegments();

  function openNotifications() {
    if (segments.at(-1) === 'notificaciones') return;
    // Notificaciones vive en el Stack de Perfil: `desde` le dice a qué pestaña volver con "atrás".
    const tab = segments[1];
    router.push({ pathname: '/perfil/notificaciones', params: tab === 'perfil' ? {} : { desde: tab } }, { withAnchor: true });
  }

  return (
    <View style={{ paddingTop: insets.top, backgroundColor: theme.navBackground }}>
      <View style={[styles.topBar, { borderBottomColor: theme.surfaceBorder }]}>
        <View style={styles.brandRow}>
          <View style={[styles.brandMark, { backgroundColor: theme.accentSoft }]}>
            <ProfileIcon name="brand" color={theme.accent} width={18} height={18} />
          </View>
          <View style={styles.brandText}>
            <View style={styles.brandNameRow}>
              <ThemedText style={[styles.brandName, { color: theme.textPrimary }]}>
                BizAInet
              </ThemedText>
              {isPro && (
                <View style={[styles.proChip, { backgroundColor: theme.accentSoft }]}>
                  <ThemedText style={[styles.proLabel, { color: theme.accent }]}>PRO</ThemedText>
                </View>
              )}
            </View>
            {onPressSubtitle ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Empresa activa: ${subtitle}. Toca para cambiar de empresa.`}
                onPress={onPressSubtitle}
                hitSlop={{ top: 12, bottom: 12, left: 8, right: 8 }}
                style={styles.subtitleButton}>
                <ThemedText numberOfLines={1} style={[styles.subtitle, { color: theme.textMuted }]}>
                  {subtitle}
                </ThemedText>
                <SymbolView tintColor={theme.textMuted} name={{ ios: 'chevron.down', android: 'expand_more', web: 'expand_more' }} size={12} />
              </Pressable>
            ) : (
              <ThemedText style={[styles.subtitle, { color: theme.textMuted }]}>{subtitle}</ThemedText>
            )}
          </View>
        </View>

        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Notificaciones"
            onPress={openNotifications}
            hitSlop={Spacing.two}
            style={[styles.iconButton, { backgroundColor: theme.surfaceInset }]}>
            <ProfileIcon name="bell" color={theme.textMuted} width={18} height={18} />
            {hasUnread && <View style={[styles.dot, { backgroundColor: theme.accent }]} />}
          </Pressable>
          {/* PersonAvatar ya pinta el fondo surfaceInset (el frame antes de que expo-image cargue
              muestra el círculo lleno) y usa cachePolicy memory-disk (la instancia nueva del header
              de cada pestaña la toma ya decodificada). */}
          <PersonAvatar
            uri={avatar}
            size={36}
            accessibilityLabel="Foto de perfil"
            ring={{ width: 2, color: theme.accent }}
          />
        </View>
      </View>
    </View>
  );
}

type TabItem = { key: string; label: string; icon: ProfileIconName; href?: string };

// "pago" necesita la empresa activa para armar su `href` (?companyId=), por eso se resuelve en
// el componente en vez de quedar fijo acá — sin empresa activa todavía (cargando o sin empresas)
// se deja sin `href` a propósito: el tab se ve pero no navega.
const PROFILE_TABS: TabItem[] = ([
  { key: 'perfil', label: 'Perfil', icon: 'person', href: '/perfil' },
  { key: 'invitaciones', label: 'Invitaciones', icon: 'mail-plus', href: '/perfil/invitaciones' },
  { key: 'pago', label: 'Pago', icon: 'card' },
  { key: 'notif', label: 'Notif.', icon: 'bell-outline', href: '/perfil/notificaciones' },
] satisfies TabItem[]).filter((tab) => PAGOS_HABILITADOS || tab.key !== 'pago');

/** Pestañas horizontales bajo el header. "Perfil" es la activa. */
export function ProfileTabs({ activeKey = 'perfil' }: { activeKey?: string }) {
  const theme = useTheme();
  const { active } = useActiveCompany();
  const { unread } = useUnreadNotifications();

  const tabs = useMemo(() => {
    if (!active) return PROFILE_TABS;
    return PROFILE_TABS.map((tab) =>
      tab.key === 'pago' ? { ...tab, href: `/perfil/pagos?companyId=${active.company.id}` } : tab
    );
  }, [active]);

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.tabsContent}
      style={[styles.tabsWrap, { borderBottomColor: theme.surfaceBorder }]}>
      {tabs.map((tab) => {
        const active = tab.key === activeKey;
        const href = tab.href;
        return (
          <Pressable
            key={tab.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={tab.label}
            disabled={!href}
            // ponytail: `href` narrows a `Href | undefined` dentro del ternario pero el closure
            // de la arrow function lo pierde (expo-router tipa rutas como union literal) — cast
            // puntual en vez de re-tipar todo TabItem.
            onPress={href ? () => router.push(href as Href) : undefined}
            style={[
              styles.tab,
              active && { backgroundColor: theme.accentSoft, borderColor: theme.accent },
            ]}>
            <ProfileIcon
              name={tab.icon}
              color={active ? theme.accent : theme.textMuted}
              width={14}
              height={14}
            />
            <ThemedText
              style={[styles.tabLabel, { color: active ? theme.accent : theme.textMuted }]}>
              {tab.label}
            </ThemedText>
            {tab.key === 'notif' && unread > 0 && <View style={[styles.dot, styles.tabDot, { backgroundColor: theme.accent }]} />}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + Spacing.half,
    borderBottomWidth: 1,
    gap: Spacing.two,
  },
  // flexShrink hasta el subtítulo: un nombre largo se corta con "…" y no empuja la campana ni el avatar.
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    flexShrink: 1,
  },
  brandText: {
    flexShrink: 1,
  },
  brandMark: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  brandName: {
    fontSize: 16,
    fontWeight: '700',
  },
  proChip: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: 6,
  },
  proLabel: {
    fontSize: 10,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 11,
    fontWeight: '500',
    flexShrink: 1,
  },
  subtitleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.half,
    minHeight: 20,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  tabsWrap: {
    flexGrow: 0,
    borderBottomWidth: 1,
  },
  tabsContent: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    gap: Spacing.two,
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: 9999,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  tabLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  tabDot: {
    position: 'relative',
    top: 0,
    right: 0,
    marginLeft: Spacing.half,
  },
});
