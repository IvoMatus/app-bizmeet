import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { MediaModal } from '@/components/ui/media-modal';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { withStableCacheKey } from '@/utils/image';

/**
 * Video adjunto a una publicación: portada liviana (sin reproductor) y, al tocarla, el reproductor a
 * pantalla completa. Así el muro nunca monta un reproductor por tarjeta ni hace autoplay (scroll,
 * ver commit 457b3a6): el `VideoPlayer` existe solo mientras el modal está abierto.
 * La portada es la imagen que se subió junto con el video (`posterUrl`); los videos sin portada, o si
 * la imagen no carga, muestran un recuadro oscuro.
 */
export function PostVideo({ url, posterUrl, style }: { url: string | undefined; posterUrl?: string; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  const [playing, setPlaying] = useState(false);
  // La URL y no un booleano: al refrescar llega otra firmada y hay que volver a intentar.
  const [failedUrl, setFailedUrl] = useState<string>();
  const hasPoster = !!posterUrl && posterUrl !== failedUrl;

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Reproducir video adjunto"
        disabled={!url}
        onPress={() => setPlaying(true)}
        style={[styles.poster, { backgroundColor: theme.buttonDark }, style]}>
        {hasPoster && (
          <Image
            source={withStableCacheKey({ uri: posterUrl })}
            cachePolicy="memory-disk"
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            onError={() => setFailedUrl(posterUrl)}
          />
        )}
        <View style={[styles.playCircle, { backgroundColor: theme.mediaScrim }]}>
          <SymbolView tintColor={theme.onMedia} name={{ ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' }} size={32} />
        </View>
        {!hasPoster && (
          <ThemedText type="smallBold" style={{ color: theme.onMedia }}>
            Video
          </ThemedText>
        )}
      </Pressable>
      {playing && url && <VideoPlayerModal url={url} onClose={() => setPlaying(false)} />}
    </>
  );
}

function VideoPlayerModal({ url, onClose }: { url: string; onClose: () => void }) {
  const player = useVideoPlayer(url, (p) => p.play());

  return (
    <MediaModal closeLabel="Cerrar video" onClose={onClose}>
      <VideoView player={player} style={styles.video} nativeControls contentFit="contain" />
    </MediaModal>
  );
}

const styles = StyleSheet.create({
  poster: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  playCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  video: {
    width: '100%',
    height: '100%',
  },
});
