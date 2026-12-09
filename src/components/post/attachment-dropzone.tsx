import { SymbolView } from 'expo-symbols';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type DropzoneProps = {
  onPress: () => void;
  disabled?: boolean;
  /** Por default, los textos de fotos; el tab Video pasa los suyos. */
  title?: string;
  caption?: string;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  icon?: ComponentProps<typeof SymbolView>['name'];
  style?: StyleProp<ViewStyle>;
};

/** Card dashed de la sección "Activos Multimedia" (Figma 2043:1204) — toca para abrir la galería. */
export function AttachmentDropzone({
  onPress,
  disabled,
  title = 'Toca para agregar fotos',
  caption = 'PNG, JPG o WEBP (hasta 10MB c/u)',
  accessibilityLabel = 'Agregar foto',
  accessibilityHint = 'Abre la galería para elegir una imagen',
  icon = { ios: 'icloud.and.arrow.up', android: 'cloud_upload', web: 'cloud_upload' },
  style,
}: DropzoneProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.zone, { backgroundColor: theme.cardElevated, borderColor: theme.accent, opacity: disabled ? 0.5 : 1 }, style]}>
      <SymbolView tintColor={theme.accent} name={icon} size={28} />
      <ThemedText type="small" style={{ color: theme.textPrimary, textAlign: 'center' }}>
        {title}
      </ThemedText>
      <ThemedText type="small" style={{ color: theme.textMuted, textAlign: 'center', fontSize: 11 }}>
        {caption}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  zone: {
    minHeight: 100,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
    padding: Spacing.three,
  },
});
