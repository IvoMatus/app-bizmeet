import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { withStableCacheKey } from '@/utils/image';

/** Foto o video a pantalla completa, con botón para cerrar ("atrás" de Android también cierra).
 * Se monta solo mientras está abierto. */
export function MediaModal({ closeLabel, onClose, children }: { closeLabel: string; onClose: () => void; children: ReactNode }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: theme.mediaScrim }]}>
        {children}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={closeLabel}
          onPress={onClose}
          hitSlop={Spacing.two}
          style={[styles.close, { top: insets.top + Spacing.two, backgroundColor: theme.mediaScrim }]}>
          <SymbolView tintColor={theme.onMedia} name={{ ios: 'xmark', android: 'close', web: 'close' }} size={20} />
        </Pressable>
      </View>
    </Modal>
  );
}

/** Foto completa, sin recortar (mensajes y detalle de publicación). */
export function ImageModal({ url, onClose }: { url: string; onClose: () => void }) {
  return (
    <MediaModal closeLabel="Cerrar imagen" onClose={onClose}>
      <Image source={withStableCacheKey({ uri: url })} accessibilityLabel="Imagen completa" contentFit="contain" style={styles.image} />
    </MediaModal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  // 40 visibles + hitSlop de 8 por lado = 56 de área táctil.
  close: {
    position: 'absolute',
    right: Spacing.three,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
