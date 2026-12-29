import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, View } from 'react-native';

import type { PostAttachment } from '@/components/post/use-post-attachments';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Una miniatura de la fila de adjuntos (Figma "Thumbnails Strip", 2043:1204): estados
 * uploading/done/error, badge "Principal" en la primera, botón eliminar. */
export function AttachmentThumbnail({
  attachment,
  isMain,
  onRemove,
  onRetry,
}: {
  // Lo usa también el dock del chat (sin `tipo`): sin `tipo` se trata como foto.
  attachment: Pick<PostAttachment, 'uri' | 'key' | 'status' | 'error'> & Partial<Pick<PostAttachment, 'tipo' | 'durationMs' | 'posterUrl'>>;
  isMain: boolean;
  onRemove: () => void;
  onRetry: () => void;
}) {
  const theme = useTheme();
  const overlayBg = theme.screenOverlay;
  const isVideo = attachment.tipo === 'VIDEO';
  const noun = isVideo ? 'video' : 'foto';
  const [failedPoster, setFailedPoster] = useState<string>();
  const poster = attachment.posterUrl !== failedPoster ? attachment.posterUrl : undefined;
  const videoColor = poster ? theme.onMedia : theme.onButtonDark;

  return (
    <View style={styles.slot}>
      {isVideo ? (
        // Portada con el ícono de reproducir encima; sin portada, ícono de video. En ambos, la duración.
        <View style={[styles.image, styles.overlay, { backgroundColor: theme.buttonDark }]}>
          {poster && <Image source={{ uri: poster }} style={styles.image} onError={() => setFailedPoster(poster)} />}
          <View style={[styles.videoBadge, poster && { backgroundColor: theme.mediaScrim }]}>
            <SymbolView
              tintColor={videoColor}
              name={poster ? { ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' } : { ios: 'video.fill', android: 'videocam', web: 'videocam' }}
              size={24}
            />
            {attachment.durationMs != null && (
              <ThemedText type="small" style={{ color: videoColor, fontSize: 11 }}>
                {formatDuration(attachment.durationMs)}
              </ThemedText>
            )}
          </View>
        </View>
      ) : (
        <Image source={{ uri: attachment.uri }} style={styles.image} />
      )}

      {attachment.status === 'uploading' && (
        <View style={[styles.image, styles.overlay, { backgroundColor: overlayBg }]}>
          <ActivityIndicator color={theme.accent} accessibilityLabel={`Subiendo ${noun}`} />
        </View>
      )}

      {attachment.status === 'error' && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Reintentar subir ${noun}`}
          accessibilityHint={attachment.error}
          onPress={onRetry}
          style={[styles.image, styles.overlay, { backgroundColor: overlayBg }]}>
          <SymbolView tintColor={theme.error} name={{ ios: 'exclamationmark.triangle', android: 'error', web: 'error' }} size={20} />
          <ThemedText type="small" style={{ color: theme.error }}>
            Reintentar
          </ThemedText>
        </Pressable>
      )}

      {isMain && attachment.status === 'done' && (
        <View style={[styles.mainBadge, { backgroundColor: theme.accent }]}>
          <ThemedText type="small" style={{ color: theme.screenBackground, fontSize: 10 }}>
            Principal
          </ThemedText>
        </View>
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Eliminar ${noun}`}
        onPress={onRemove}
        hitSlop={12}
        style={[styles.removeButton, { backgroundColor: theme.error }]}>
        <SymbolView tintColor={theme.onButtonDark} name={{ ios: 'xmark', android: 'close', web: 'close' }} size={12} />
      </Pressable>
    </View>
  );
}

/** 42000 → "0:42". */
function formatDuration(ms: number): string {
  const total = Math.round(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

const styles = StyleSheet.create({
  slot: {
    width: 80,
    height: 80,
    borderRadius: Spacing.two,
  },
  image: {
    width: '100%',
    height: '100%',
    borderRadius: Spacing.two,
    position: 'absolute',
    top: 0,
    left: 0,
  },
  overlay: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.half,
  },
  videoBadge: {
    alignItems: 'center',
    gap: Spacing.half,
    padding: Spacing.one,
    borderRadius: Spacing.two,
  },
  mainBadge: {
    position: 'absolute',
    bottom: 2,
    left: 2,
    right: 2,
    borderRadius: 4,
    paddingVertical: 2,
    alignItems: 'center',
  },
  removeButton: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
