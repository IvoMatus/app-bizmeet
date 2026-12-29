import type { BottomTabBarProps as TabsBarProps } from 'expo-router/tabs';
import { useEffect, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ProfileIcon, type ProfileIconName } from '@/components/profile/profile-icons';
import { ThemedText } from '@/components/themed-text';
import { EnterpriseLogo, PersonAvatar } from '@/components/ui/avatar';
import { Spacing } from '@/constants/theme';
import { useActiveCompany } from '@/hooks/use-active-company';
import { confirmExitIfNeeded } from '@/hooks/use-discard-guard';
import { useProfileAvatar } from '@/hooks/use-profile-avatar';
import { useTheme } from '@/hooks/use-theme';

/** key = nombre de la ruta en el Tabs de (tabs) (los grupos con Stack propio van con paréntesis). */
type NavItem = { key: string; label: string; icon?: ProfileIconName };

const BOTTOM_NAV_ITEMS: NavItem[] = [
  { key: '(home)', label: 'Inicio', icon: 'home' },
  { key: '(messages)', label: 'Mensajes', icon: 'chat' },
  { key: '(benefits)', label: 'Beneficios', icon: 'gift' },
  { key: '(network)', label: 'Red', icon: 'network' },
  { key: '(company)', label: 'Empresa' },
  { key: 'perfil', label: 'Perfil' },
];

type BottomTabBarProps = Pick<TabsBarProps, 'state' | 'navigation'>;

/** Barra inferior compartida de 6 destinos. "Empresa" usa el logo y el nombre de la empresa activa y "Perfil" el avatar. */
export function BottomTabBar({ state, navigation }: BottomTabBarProps) {
  const theme = useTheme();
  const avatar = useProfileAvatar();
  // Sale del provider compartido: editar empresa llama `reload()` tras subir el logo y el
  // selector de empresa cambia `active`, así que la barra se actualiza sola en ambos casos.
  const company = useActiveCompany().active?.company;
  // Equivalente a `tabBarHideOnKeyboard` (no aplica con `tabBar` custom): con el
  // KeyboardAvoidingView del root `_layout.tsx` la barra subiría sobre el teclado, con su inset
  // inferior, y le comería alto al formulario.
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardOpen(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  if (keyboardOpen) return null;

  return (
    <SafeAreaView
      edges={['bottom']}
      style={[
        styles.container,
        { backgroundColor: theme.navBackground, borderTopColor: theme.surfaceBorder },
      ]}>
      <View style={styles.bar}>
        {BOTTOM_NAV_ITEMS.map((item) => {
          const route = state.routes.find((r) => r.name === item.key);
          if (!route) return null;
          const active = state.routes[state.index].key === route.key;
          const color = active ? theme.accent : theme.textMuted;
          const companyName = item.key === '(company)' ? company?.name : undefined;
          // Press canónico de tabs: `tabPress` + navigate si no es la activa. En la activa, el
          // Stack de la pestaña escucha `tabPress` y vuelve a su raíz (popToTop) — eso remueve
          // pantallas, así que una hija con cambios sin guardar lo frena con su propio
          // `beforeRemove` (useDiscardGuard). Cambiar a OTRA tab no remueve nada (solo cambia el
          // foco), por eso ahí pasa antes por confirmExitIfNeeded.
          const emitTabPress = () =>
            navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          const onPress = active
            ? emitTabPress
            : () =>
                confirmExitIfNeeded(() => {
                  if (!emitTabPress().defaultPrevented) navigation.navigate(route.name);
                });
          return (
            <Pressable
              key={item.key}
              accessibilityRole="tab"
              accessibilityLabel={companyName ? `${item.label}: ${companyName}` : item.label}
              accessibilityState={{ selected: active }}
              onPress={onPress}
              style={[styles.item, item.key === '(company)' && styles.companyItem]}>
              {item.key === '(company)' ? (
                <View style={[styles.circle, { backgroundColor: theme.buttonDark }]}>
                  <EnterpriseLogo uri={company?.logoUrl} size={30} round />
                </View>
              ) : item.key === 'perfil' ? (
                <PersonAvatar uri={avatar} size={36} ring={{ width: 2, color: theme.accent }} />
              ) : (
                <View
                  style={[
                    styles.circle,
                    { backgroundColor: active ? theme.accentSoft : theme.surfaceInset },
                  ]}>
                  {item.icon && <ProfileIcon name={item.icon} color={color} width={18} height={18} />}
                </View>
              )}
              <ThemedText numberOfLines={1} style={[styles.label, { color }]}>
                {companyName ?? item.label}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    borderTopWidth: 1,
  },
  bar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: Spacing.two,
    paddingBottom: Spacing.one,
  },
  item: {
    alignItems: 'center',
    gap: Spacing.half,
    minWidth: 48,
    minHeight: 44,
    flexShrink: 1,
  },
  // El ancho no depende del nombre (así no mueve las otras pestañas): parte del mínimo y crece hasta
  // 72 solo con el lugar que sobra. Con letra grande o pantalla angosta cede antes que las demás.
  companyItem: {
    flexBasis: 48,
    flexGrow: 1,
    maxWidth: 72,
  },
  circle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 12,
    fontWeight: '500',
  },
});
