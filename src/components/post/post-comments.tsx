import { useAuth } from '@clerk/expo';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { timeAgo } from '@/components/post/post-data';
import { ThemedText } from '@/components/themed-text';
import { showAlert } from '@/components/ui/app-alert';
import { PersonAvatar } from '@/components/ui/avatar';
import { Spacing } from '@/constants/theme';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useTheme } from '@/hooks/use-theme';
import { cargoTexto, createPostComment, deletePostComment, fetchPostComments, type ComentarioView } from '@/utils/api';

/**
 * Comentarios de una publicación (T3.3), más nuevos primero. `postId` null = todavía no se sabe si
 * el lector los puede ver (vista COMPLETA). `onCountChange`: el contador vive en la publicación,
 * que es quien lo trae de la API.
 */
export function usePostComments(postId: string | null, companyId: string | undefined, onCountChange: (delta: 1 | -1) => void) {
  const getToken = useAuthToken();
  const [comments, setComments] = useState<ComentarioView[] | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  // Solo vale la última lectura pedida (cambio de empresa, reintento, comentar con la lista cargando).
  const lastRead = useRef(0);

  const token = useCallback(async () => {
    const t = await getToken();
    if (!t) throw new Error('No se pudo obtener la sesión.');
    return t;
  }, [getToken]);

  const load = useCallback(
    async (cursor?: string) => {
      if (!postId || !companyId) return;
      const read = ++lastRead.current;
      await token()
        .then((t) => fetchPostComments(postId, companyId, t, cursor))
        .then((page) => {
          if (read !== lastRead.current) return;
          setComments((prev) => (cursor && prev ? [...prev, ...page.items] : page.items));
          setNextCursor(page.nextCursor);
          setFailed(false);
        })
        .catch(() => read === lastRead.current && setFailed(true));
    },
    [postId, companyId, token]
  );

  useEffect(() => {
    load();
  }, [load]);

  /** Página siguiente; tras un error, reintenta la que falló (sin nada cargado, la primera). */
  function loadMore() {
    setFailed(false);
    return load(nextCursor ?? undefined);
  }

  /** Tira el error de la API: su `message` ya dice qué pasó (422 = qué datos de contacto quitar). */
  async function send(texto: string) {
    if (!postId || !companyId) return;
    const sent = await createPostComment(postId, companyId, texto, await token());
    onCountChange(1);
    if (comments) setComments((prev) => [sent, ...(prev ?? [])]);
    else loadMore();
  }

  async function remove(id: string) {
    if (!postId || !companyId) return;
    await deletePostComment(postId, id, companyId, await token());
    onCountChange(-1);
    setComments((prev) => prev?.filter((c) => c.id !== id) ?? null);
  }

  return { comments, hasMore: nextCursor !== null, failed, loadMore, send, remove };
}

function CommentRow({ comment, onRemove }: { comment: ComentarioView; onRemove?: () => Promise<void> }) {
  const theme = useTheme();
  const [removing, setRemoving] = useState(false);
  const { autor } = comment;
  const { empresa } = autor;
  const nombre = autor.nombre ?? 'Miembro del equipo';
  const cargo = cargoTexto(autor.cargo);
  const cargoLabel = cargo && <ThemedText style={[styles.meta, { color: theme.textMuted }]}>{cargo}</ThemedText>;

  function confirmRemove() {
    showAlert('Eliminar comentario', 'Se eliminará de forma definitiva.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: () => {
          setRemoving(true);
          onRemove?.()
            .then(() => AccessibilityInfo.announceForAccessibility('Comentario eliminado'))
            .catch((e: Error) => {
              setRemoving(false);
              showAlert('No se pudo eliminar', e.message);
            });
        },
      },
    ]);
  }

  return (
    <View style={[styles.row, { opacity: removing ? 0.5 : 1 }]}>
      <PersonAvatar uri={autor.fotoUrl} size={36} />
      <View style={styles.body}>
        <View style={styles.rowHeader}>
          <View style={styles.author}>
            <View style={styles.pair}>
              <ThemedText type="smallBold" style={{ color: theme.textPrimary }}>
                {nombre}
              </ThemedText>
              <ThemedText style={[styles.meta, { color: theme.textMuted }]}>{timeAgo(comment.createdAt)}</ThemedText>
            </View>
            {empresa ? (
              <Pressable
                accessibilityRole="link"
                accessibilityLabel={`${empresa.name}${cargo ? `, ${cargo}` : ''}. Ver empresa`}
                // Línea de 16 + 14 por lado = 44 de área táctil.
                hitSlop={{ top: META_HIT_SLOP, bottom: META_HIT_SLOP }}
                onPress={() => router.push(`/empresa/${empresa.id}`)}
                style={styles.pair}>
                <ThemedText style={[styles.meta, styles.company, { color: theme.accentText }]}>{empresa.name}</ThemedText>
                {cargoLabel}
              </Pressable>
            ) : (
              <View style={styles.pair}>
                <ThemedText style={[styles.meta, { color: theme.textMuted }]}>Empresa no disponible</ThemedText>
                {cargoLabel}
              </View>
            )}
          </View>
          {onRemove && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Eliminar mi comentario"
              accessibilityState={{ disabled: removing, busy: removing }}
              disabled={removing}
              onPress={confirmRemove}
              style={styles.remove}>
              <SymbolView tintColor={theme.textMuted} name={{ ios: 'trash', android: 'delete', web: 'delete' }} size={18} />
            </Pressable>
          )}
        </View>
        <ThemedText type="body" style={{ color: theme.textBody }}>
          {comment.texto}
        </ThemedText>
      </View>
    </View>
  );
}

type PostCommentsProps = Pick<ReturnType<typeof usePostComments>, 'comments' | 'hasMore' | 'failed' | 'loadMore' | 'remove'> & {
  /** `comentariosCount` de la publicación. */
  count: number | undefined;
  companyId: string | undefined;
  /** false = solo lectura (el Club, o un plan sin comentarios): la lista vacía no invita a comentar. */
  canComment: boolean;
};

/** Sección "Comentarios (N)" del detalle. Parte de "Comentarios destacados" de Figma (2043:2309 /
 * 2043:777), pero empresa y cargo van separados por espacio y no como "Cargo • Empresa"; el resto
 * sale de las demás cards del detalle.
 * ponytail: sin virtualizar (vive en el ScrollView del detalle, de a 20) — pasar a FlatList si una
 * publicación llega a cientos de comentarios. */
export function PostComments({ comments, hasMore, failed, loadMore, remove, count, companyId, canComment }: PostCommentsProps) {
  const theme = useTheme();
  const { userId } = useAuth();
  const [loadingMore, setLoadingMore] = useState(false);
  // Con la lista completa a la vista, el número es el de la lista (el de la publicación pudo quedar viejo).
  const total = comments && !hasMore ? comments.length : count;

  const more = () => {
    setLoadingMore(true);
    loadMore().finally(() => setLoadingMore(false));
  };

  return (
    <View style={[styles.card, { backgroundColor: theme.cardElevated, borderColor: theme.surfaceBorder }]}>
      <ThemedText type="smallBold" accessibilityRole="header" style={{ color: theme.textPrimary }}>
        Comentarios{total ? ` (${total})` : ''}
      </ThemedText>

      {comments?.map((comment) => (
        <CommentRow
          key={comment.id}
          comment={comment}
          onRemove={
            comment.autor.userId === userId && comment.autor.empresa?.id === companyId ? () => remove(comment.id) : undefined
          }
        />
      ))}

      {failed ? (
        <Pressable accessibilityRole="button" onPress={more} style={styles.action}>
          <ThemedText type="small" style={[styles.centered, { color: theme.textMuted }]}>
            No se pudieron cargar los comentarios. Toca para reintentar.
          </ThemedText>
        </Pressable>
      ) : !comments || loadingMore ? (
        <ActivityIndicator color={theme.accent} accessibilityLabel="Cargando comentarios" style={styles.action} />
      ) : hasMore ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Ver más comentarios" onPress={more} style={styles.action}>
          <ThemedText type="smallBold" style={[styles.centered, { color: theme.accentText }]}>
            Ver más
          </ThemedText>
        </Pressable>
      ) : comments.length === 0 ? (
        <ThemedText type="small" style={{ color: theme.textMuted }}>
          {canComment ? 'Sé el primero en comentar.' : 'Todavía no hay comentarios.'}
        </ThemedText>
      ) : null}
    </View>
  );
}

const META_HIT_SLOP = 14;

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    borderWidth: 1,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  body: {
    flex: 1,
    gap: Spacing.one,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  author: {
    flex: 1,
  },
  // Nombre + tiempo y empresa + cargo, separados por espacio. Si no entran, el segundo baja de línea.
  pair: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: Spacing.two,
  },
  meta: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '400',
  },
  company: {
    fontWeight: '600',
  },
  // 44 de área táctil; los márgenes dejan el ícono (18) centrado con el nombre (línea de 20) y
  // contra el borde derecho del texto.
  remove: {
    width: 44,
    height: 44,
    marginTop: -(44 - 20) / 2,
    marginRight: -(44 - 18) / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  action: {
    minHeight: 44,
    justifyContent: 'center',
  },
  centered: {
    textAlign: 'center',
  },
});
