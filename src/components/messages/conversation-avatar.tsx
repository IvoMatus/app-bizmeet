import { StyleSheet, View } from 'react-native';

import { EnterpriseLogo, PersonAvatar } from '@/components/ui/avatar';
import { useTheme } from '@/hooks/use-theme';

/**
 * Logo de la empresa + avatar de la persona superpuesto abajo a la derecha (Figma: 48 + 24 en
 * (28,28) en la bandeja, 40 + 20 en la cabecera de la conversación). Decorativo: el nombre ya lo
 * lee la fila/cabecera que lo contiene.
 */
export function ConversationAvatar({ logoUrl, fotoUrl, size = 48 }: { logoUrl?: string | null; fotoUrl?: string | null; size?: number }) {
  const theme = useTheme();
  const small = size / 2;
  const offset = size - small + 4;
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants" style={{ width: offset + small, height: offset + small }}>
      <EnterpriseLogo uri={logoUrl} size={size} round />
      <View style={[styles.person, { top: offset, left: offset, borderRadius: small / 2 + 2, backgroundColor: theme.feedCard }]}>
        <PersonAvatar uri={fotoUrl} size={small} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  person: {
    position: 'absolute',
    padding: 2,
    marginTop: -2,
    marginLeft: -2,
  },
});
