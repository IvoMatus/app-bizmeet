import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Pressable, ScrollView, StyleSheet, View, type TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuthToken } from '@/hooks/use-auth-token';

import { ChatInputDock } from '@/components/messages/chat-input-dock';
import { ContactButton } from '@/components/messages/contact-button';
import { PlanNotice } from '@/components/messages/quota-card';
import { PostAttachmentGallery } from '@/components/post/post-attachment-gallery';
import { PostComments, usePostComments } from '@/components/post/post-comments';
import { POST_TYPE_LABEL, timeAgo } from '@/components/post/post-data';
import { ImpactMetricsGrid, PostChannelsCard } from '@/components/post/post-extras';
import { LikeIcon, usePostLike } from '@/components/post/use-post-like';
import { rubroNombre, useRubrosCatalog } from '@/components/post/use-rubros-catalog';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { EnterpriseLogo } from '@/components/ui/avatar';
import { ImageModal } from '@/components/ui/media-modal';
import { Spacing } from '@/constants/theme';
import { useActiveCompany } from '@/hooks/use-active-company';
import { useTheme } from '@/hooks/use-theme';
import { COMENTARIO_MAX, fetchCompany, fetchPost, type CompanyDetail, type MensajeInput, type PostDetailView } from '@/utils/api';

export default function PublicacionDetalleScreen() {
  const theme = useTheme();
  const getToken = useAuthToken();
  // `comentarios=1`: abre en la sección de comentarios ("Comentar" del muro, notificación).
  const { id, comentarios } = useLocalSearchParams<{ id: string; comentarios?: string }>();
  const { active, context } = useActiveCompany();
  const companyId = active?.company.id;
  const [detail, setDetail] = useState<PostDetailView | null>(null);
  const [author, setAuthor] = useState<CompanyDetail | null>(null);
  const { rubros: catalog } = useRubrosCatalog();
  const [error, setError] = useState<string | null>(null);
  const [openImageKey, setOpenImageKey] = useState<string | null>(null);
  // Solo vale la última carga: al cambiar de empresa activa (abrir desde una notificación), el 404
  // de la anterior puede llegar después de la respuesta buena.
  const lastLoad = useRef(0);

  const load = useCallback(() => {
    const viewerId = active?.company.id;
    const current = ++lastLoad.current;
    getToken()
      .then(async (token) => {
        if (!token) throw new Error('No se pudo obtener la sesión.');
        const response = await fetchPost(id, token, viewerId);
        if (current !== lastLoad.current) return;
        setDetail(response);
        setError(null);
        if (response.vista === 'COMPLETA') {
          const company = await fetchCompany(response.post.companyId, token, viewerId).catch(() => null);
          if (current === lastLoad.current) setAuthor(company);
        }
      })
      .catch((e: Error) => {
        if (current !== lastLoad.current) return;
        setDetail(null);
        setError(e.message);
      });
  }, [getToken, id, active]);

  useEffect(() => {
    load();
  }, [load]);

  const { send, ...comments } = usePostComments(detail?.vista === 'COMPLETA' ? id : null, companyId, (delta) =>
    setDetail((prev) =>
      prev?.vista === 'COMPLETA' ? { ...prev, post: { ...prev.post, comentariosCount: (prev.post.comentariosCount ?? 0) + delta } } : prev
    )
  );
  const like = usePostLike(id);
  const [sendError, setSendError] = useState<string | null>(null);
  const inputRef = useRef<TextInput>(null);
  const scrollRef = useRef<ScrollView>(null);
  const commentsY = useRef(0);
  // Mientras sea true, la sección de comentarios queda arriba aunque lo de encima termine de cargar
  // y la mueva. Lo suelta el primer arrastre del usuario.
  const pinComments = useRef(comentarios === '1');

  function showComments() {
    pinComments.current = true;
    scrollRef.current?.scrollTo({ y: commentsY.current });
  }

  async function onSend({ texto }: MensajeInput): Promise<boolean> {
    if (!texto) return false;
    setSendError(null);
    try {
      await send(texto);
      showComments();
      AccessibilityInfo.announceForAccessibility('Comentario publicado');
      return true;
    } catch (e) {
      const { message } = e as Error;
      setSendError(message);
      AccessibilityInfo.announceForAccessibility(message);
      return false;
    }
  }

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
  const openImage = post.adjuntos.find((a) => a.key === openImageKey);
  const canComment = context?.derechos.comment?.permitida !== false;
  const isClub = active?.company.tipo === 'CLUB';

  return (
    <ThemedView type="screenBackground" style={styles.flex}>
      {/* Sin inset inferior: ya lo pone la barra de (tabs) y separaría el campo de comentar. */}
      <SafeAreaView edges={['top']} style={styles.flex}>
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

        <ScrollView
          ref={scrollRef}
          style={styles.flex}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          onScrollBeginDrag={() => {
            pinComments.current = false;
          }}>
          {/* RN-PUB-06: el perfil básico no ve adjuntos de requerimientos — viene vacío, no es error. */}
          <PostAttachmentGallery adjuntos={post.adjuntos} onPressImage={setOpenImageKey} />
          {openImage?.url && <ImageModal url={openImage.url} onClose={() => setOpenImageKey(null)} />}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Ver empresa ${author?.name ?? post.companyId}`}
            onPress={() => router.push(`/empresa/${post.companyId}`)}
            style={[styles.card, styles.authorCard, { backgroundColor: theme.cardElevated, borderColor: theme.surfaceBorder }]}>
            {post.empresa?.logoUrl ? (
              <EnterpriseLogo uri={post.empresa.logoUrl} size={44} round />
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
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={like.label}
              disabled={!like.onPress}
              accessibilityState={{ disabled: !like.onPress, selected: like.liked }}
              onPress={like.onPress}
              style={styles.reactionButton}>
              <LikeIcon liked={like.liked} size={18} />
              <ThemedText type="small" numberOfLines={1} style={{ color: like.liked ? theme.like : theme.textMuted }}>
                Me gusta
              </ThemedText>
              {like.count > 0 && (
                <ThemedText type="small" style={{ color: like.liked ? theme.like : theme.textMuted }}>
                  {like.count}
                </ThemedText>
              )}
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Comentar"
              onPress={() => {
                showComments();
                inputRef.current?.focus();
              }}
              style={styles.reactionButton}>
              <SymbolView tintColor={theme.textMuted} name={{ ios: 'bubble.right', android: 'chat_bubble_outline', web: 'chat_bubble' }} size={18} />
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

          <View
            onLayout={(e) => {
              commentsY.current = e.nativeEvent.layout.y;
              // Un cuadro después: onLayout llega antes de que la vista nativa crezca y el scroll se
              // cortaba en el alto anterior.
              requestAnimationFrame(() => {
                if (pinComments.current) scrollRef.current?.scrollTo({ y: commentsY.current, animated: false });
              });
            }}>
            <PostComments
              {...comments}
              loadMore={() => {
                pinComments.current = false;
                return comments.loadMore();
              }}
              count={post.comentariosCount}
              companyId={companyId}
              canComment={canComment}
            />
          </View>
        </ScrollView>

        {(sendError || !canComment) && (
          <View style={styles.notice}>
            <PlanNotice
              message={
                canComment
                  ? sendError!
                  : isClub
                    ? 'El Club puede ver los comentarios, pero no comentar.'
                    : 'Tu empresa no puede comentar con su plan actual.'
              }
              planCta={!canComment && !isClub}
            />
          </View>
        )}
        {companyId && canComment && (
          <ChatInputDock
            companyId={companyId}
            noun="comentario"
            attachments={false}
            maxLength={COMENTARIO_MAX}
            inputRef={inputRef}
            onSend={onSend}
          />
        )}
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
    paddingBottom: Spacing.four,
  },
  notice: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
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
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  // Ancho según el contenido (no `flex: 1`): con el número de likes o letra grande, tres columnas iguales
  // no alcanzan a 360dp y los textos se pisaban. Si no entran, bajan de línea.
  reactionButton: {
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
    minHeight: 44,
  },
});
