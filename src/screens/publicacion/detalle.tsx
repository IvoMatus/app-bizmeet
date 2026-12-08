import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuthToken } from '@/hooks/use-auth-token';

import { ContactButton } from '@/components/messages/contact-button';
import { AvatarSlot } from '@/components/messages/conversation-avatar';
import { PostAttachmentGallery } from '@/components/post/post-attachment-gallery';
import { POST_TYPE_LABEL, timeAgo } from '@/components/post/post-data';
import { ImpactMetricsGrid, PostChannelsCard } from '@/components/post/post-extras';
import { rubroNombre, useRubrosCatalog } from '@/components/post/use-rubros-catalog';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useActiveCompany } from '@/hooks/use-active-company';
import { useTheme } from '@/hooks/use-theme';
import { fetchCompany, fetchPost, type CompanyDetail, type PostDetailView } from '@/utils/api';

export default function PublicacionDetalleScreen() {
  const theme = useTheme();
  const getToken = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { active } = useActiveCompany();
  const [detail, setDetail] = useState<PostDetailView | null>(null);
  const [author, setAuthor] = useState<CompanyDetail | null>(null);
  const { rubros: catalog } = useRubrosCatalog();
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    getToken()
      .then((token) => {
        if (!token) throw new Error('No se pudo obtener la sesión.');
        return fetchPost(id, token, active?.company.id).then(async (response) => {
          setDetail(response);
          setError(null);
          if (response.vista === 'COMPLETA') {
            setAuthor(await fetchCompany(response.post.companyId, token, active?.company.id).catch(() => null));
          }
        });
      })
      .catch((e: Error) => {
        setDetail(null);
        setError(e.message);
      });
  }, [getToken, id, active]);

  useEffect(() => {
    load();
  }, [load]);

  if (error) {
    return (
      <ThemedView type="screenBackground" style={styles.flex}>
        <SafeAreaView style={styles.flex}>
          <Pressable onPress={load} accessibilityRole="button" accessibilityLabel="Reintentar">
            <ThemedText style={{ color: theme.textMuted, textAlign: 'center', marginTop: Spacing.five }}>
              {error} Toca para reintentar.
            </ThemedText>
          </Pressable>
        </SafeAreaView>
      </ThemedView>
    );
  }

  if (!detail) {
    return (
      <ThemedView type="screenBackground" style={styles.flex}>
        <SafeAreaView style={styles.flex}>
          <ActivityIndicator color={theme.accent} style={styles.loading} />
        </SafeAreaView>
      </ThemedView>
    );
  }

  // RN-PUB-07: mismo motivo que PostCardBasic en el feed — perfil básico (sin empresa activa)
  // solo ve título/tipo/rubros de publicaciones que no sean REQUERIMIENTO.
  if (detail.vista === 'SIN_DETALLE') {
    const basic = detail.post;
    return (
      <ThemedView type="screenBackground" style={styles.flex}>
        <SafeAreaView style={styles.flex}>
          <View style={styles.header}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Volver"
              onPress={() => router.back()}
              style={[styles.headerButton, { backgroundColor: theme.card }]}>
              <SymbolView tintColor={theme.textPrimary} name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} size={18} />
            </Pressable>
          </View>
          <View style={styles.content}>
            <View style={[styles.card, styles.descriptionCard, { backgroundColor: theme.cardElevated, borderColor: theme.surfaceBorder }]}>
              <View style={[styles.categoryBadge, styles.ctaBadge, { backgroundColor: theme.accentSoft }]}>
                <ThemedText type="small" style={{ color: theme.accent, fontWeight: '700' }}>
                  {POST_TYPE_LABEL[basic.tipo]}
                </ThemedText>
              </View>
              <ThemedText style={[styles.title, { color: theme.textPrimary }]}>{basic.titulo}</ThemedText>
              <Pressable
                accessibilityRole="link"
                accessibilityLabel="Crea tu empresa para ver el detalle completo"
                onPress={() => router.push('/empresa/crear')}
                style={styles.ctaLink}>
                <ThemedText type="small" style={{ color: theme.accent, fontWeight: '700' }}>
                  Crea tu empresa para ver el detalle completo →
                </ThemedText>
              </Pressable>
            </View>
          </View>
        </SafeAreaView>
      </ThemedView>
    );
  }

  const post = detail.post;

  return (
    <ThemedView type="screenBackground" style={styles.flex}>
      <SafeAreaView style={styles.flex}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Volver"
            onPress={() => router.back()}
            style={[styles.headerButton, { backgroundColor: theme.card }]}>
            <SymbolView tintColor={theme.textPrimary} name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} size={18} />
          </Pressable>
          <View style={[styles.categoryBadge, { backgroundColor: theme.accentSoft }]}>
            <ThemedText type="small" style={{ color: theme.accent, fontWeight: '700' }}>
              {POST_TYPE_LABEL[post.tipo]}
            </ThemedText>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Guardar publicación (próximamente)"
            // TODO: guardar publicación — fuera de alcance T3.1/T3.2.
            disabled
            accessibilityState={{ disabled: true }}
            style={[styles.headerButton, { backgroundColor: theme.card }]}>
            <SymbolView tintColor={theme.textPrimary} name={{ ios: 'bookmark', android: 'bookmark_border', web: 'bookmark' }} size={18} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.content}>
          {/* RN-PUB-06: el perfil básico no ve adjuntos de requerimientos — viene vacío, no es error. */}
          <PostAttachmentGallery adjuntos={post.adjuntos} />

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Ver empresa ${author?.name ?? post.companyId}`}
            onPress={() => router.push(`/empresa/${post.companyId}`)}
            style={[styles.card, styles.authorCard, { backgroundColor: theme.cardElevated, borderColor: theme.surfaceBorder }]}>
            {post.empresa?.logoUrl ? (
              <AvatarSlot uri={post.empresa.logoUrl} size={44} icon="company" />
            ) : (
              <View style={[styles.authorIcon, { backgroundColor: theme.surfaceInset, borderColor: theme.surfaceBorder }]}>
                <SymbolView tintColor={theme.textMuted} name={{ ios: 'building.2', android: 'business', web: 'business' }} size={18} />
              </View>
            )}
            <View style={styles.authorInfo}>
              <ThemedText type="smallBold" style={{ color: theme.textPrimary }}>
                {author?.name ?? 'Cargando empresa…'}
              </ThemedText>
              <ThemedText type="small" style={{ color: theme.textMuted }}>
                {timeAgo(post.createdAt)}
              </ThemedText>
            </View>
            <View style={[styles.verButton, { backgroundColor: theme.buttonDark }]}>
              <ThemedText type="small" style={{ color: theme.accent, fontWeight: '700' }}>
                Ver Empresa
              </ThemedText>
            </View>
          </Pressable>

          {/* Sin empresa (ya no existe) no hay a quién contactar. */}
          {post.empresa && (
            <ContactButton
              destinatario={{ userId: post.autor.userId, companyId: post.companyId }}
              empresa={post.empresa}
              persona={post.autor}
            />
          )}

          <View style={[styles.card, styles.descriptionCard, { backgroundColor: theme.cardElevated, borderColor: theme.surfaceBorder }]}>
            <ThemedText type="h3" style={{ color: theme.textPrimary }}>
              {post.titulo}
            </ThemedText>
            <View style={styles.chipsRow}>
              {post.rubros.map((codigo) => (
                <View key={codigo} style={[styles.chip, { backgroundColor: theme.surfaceInset }]}>
                  <ThemedText type="small" style={{ color: theme.textMuted }}>
                    {rubroNombre(catalog, codigo)}
                  </ThemedText>
                </View>
              ))}
            </View>
            <ThemedText type="body" style={{ color: theme.textMuted }}>
              {post.descripcion}
            </ThemedText>
            <ImpactMetricsGrid metrics={post.impactMetrics} />
          </View>

          <PostChannelsCard socialMedia={post.socialMedia} companyName={post.empresa?.name ?? author?.name ?? null} />

          <View style={[styles.card, styles.reactionsCard, { backgroundColor: theme.cardElevated, borderColor: theme.surfaceBorder }]}>
            {/* TODO T3.3: likes/comentarios reales — el backend hoy no expone contadores. */}
            <Pressable accessibilityRole="button" accessibilityLabel="Me gusta (próximamente)" disabled accessibilityState={{ disabled: true }} style={styles.reactionButton}>
              <SymbolView tintColor={theme.textMuted} name={{ ios: 'heart', android: 'favorite_border', web: 'favorite' }} size={18} />
              <ThemedText type="small" numberOfLines={1} style={{ color: theme.textMuted }}>
                Me gusta
              </ThemedText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Comentar, próximamente"
              accessibilityState={{ disabled: true }}
              disabled
              style={styles.reactionButton}>
              <SymbolView tintColor={theme.textMuted} name={{ ios: 'bubble.right', android: 'chat_bubble_outline', web: 'chat_bubble' }} size={18} />
              {/* "(próximamente)" vive en el accessibilityLabel — visible queda corto, igual que "Me gusta", para no desbordar la fila con Inter (más ancha que Roboto). */}
              <ThemedText type="small" numberOfLines={1} style={{ color: theme.textMuted }}>
                Comentar
              </ThemedText>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Difundir" style={styles.reactionButton} onPress={() => {}}>
              <SymbolView tintColor={theme.textMuted} name={{ ios: 'square.and.arrow.up', android: 'share', web: 'share' }} size={18} />
              <ThemedText type="small" numberOfLines={1} style={{ color: theme.textMuted }}>
                Difundir
              </ThemedText>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  loading: {
    marginTop: Spacing.five,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryBadge: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: 9999,
  },
  ctaBadge: {
    alignSelf: 'flex-start',
  },
  ctaLink: {
    minHeight: 44,
    justifyContent: 'center',
  },
  content: {
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.six,
  },
  card: {
    borderRadius: 12,
    borderWidth: 1,
    padding: Spacing.three,
  },
  authorCard: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  authorIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  authorInfo: {
    flex: 1,
    gap: Spacing.half,
    marginLeft: Spacing.two,
  },
  verButton: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: 8,
    minHeight: 44,
    justifyContent: 'center',
  },
  descriptionCard: {
    gap: Spacing.two,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  chip: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: 6,
  },
  reactionsCard: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  reactionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
    minHeight: 44,
  },
});
