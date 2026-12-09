import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { withStableCacheKey } from '@/utils/image';

type AvatarProps = { uri: string | null | undefined; size: number };

/** Logo de empresa con el edificio como fallback si no hay `uri`. Cuadrado de radio 12 (cards,
 * ficha, posts); `round` para el tab Empresa, la bandeja de mensajes y el autor del post. */
export function EnterpriseLogo({ uri, size, round = false }: AvatarProps & { round?: boolean }) {
  return <AvatarSlot uri={uri} size={size} radius={round ? size / 2 : 12} icon="company" />;
}

/** Foto de persona, siempre redonda, con la silueta como fallback si no hay `uri`. */
export function PersonAvatar({ uri, size }: AvatarProps) {
  return <AvatarSlot uri={uri} size={size} radius={size / 2} icon="person" />;
}

/** Imagen con `cacheKey` estable (sin la firma del query) o, sin URL, el ícono en `surfaceInset`. */
function AvatarSlot({ uri, size, radius, icon }: AvatarProps & { radius: number; icon: 'company' | 'person' }) {
  const theme = useTheme();
  const shape = { width: size, height: size, borderRadius: radius };
  // memory-disk: el default 'disk' saltea la caché en memoria en Android y redecodifica cada logo
  // en cada montaje (el mismo logo, una vez por post del muro). Seguro: la API usa key nueva por subida.
  if (uri)
    return (
      <Image
        source={withStableCacheKey({ uri })}
        cachePolicy="memory-disk"
        style={[shape, { backgroundColor: theme.surfaceInset }]}
        contentFit="cover"
      />
    );
  return (
    <View style={[shape, styles.fallback, { backgroundColor: theme.surfaceInset }]}>
      <SymbolView
        tintColor={theme.textMuted}
        name={icon === 'company' ? { ios: 'building.2', android: 'business', web: 'business' } : { ios: 'person.fill', android: 'person', web: 'person' }}
        size={size / 2}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
