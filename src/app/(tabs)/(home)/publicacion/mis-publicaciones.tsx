import { router, useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuthToken } from '@/hooks/use-auth-token';

import { POST_TYPE_LABEL, timeAgo } from '@/components/post/post-data';
import { rubroNombre, useRubrosCatalog } from '@/components/post/use-rubros-catalog';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useActiveCompany } from '@/hooks/use-active-company';
import { useTheme } from '@/hooks/use-theme';
import { fetchPostQuota, fetchPostsFeed, type PostQuotaView, type PostView, type Rubro, type TipoPublicacion } from '@/utils/api';

// Punto de entrada: botón "lista" en el header de Inicio (ver src/app/(tabs)/index.tsx).
// No hay frame de Figma para esta pantalla — extrapolada del patrón de CompanyCard/"Mis Empresas".
// No existe un endpoint "mis publicaciones": se pide el feed de la empresa activa y se filtra
// client-side por companyId (aproximación — el cupo y la propiedad son a nivel empresa, no autor).

function QuotaRow({ quota, error, onRetry }: { quota: PostQuotaView | null; error: string | null; onRetry: () => void }) {
  const theme = useTheme();

  if (error) {
    return (
      <Pressable onPress={onRetry} accessibilityRole="button" accessibilityLabel="Reintentar cargar cupos" style={{ paddingHorizontal: Spacing.three }}>
        <ThemedText type="small" style={{ color: theme.error }}>
          {error} Toca para reintentar.
        </ThemedText>
      </Pressable>
    );
  }
  if (!quota) return <ActivityIndicator color={theme.accent} style={{ marginVertical: Spacing.two }} />;

  // `limite` llega null si ese tipo no está permitido (plan, rol o empresa bloqueada).
  const cupos = Object.entries(quota.cupos);
  return (
    <View style={styles.quota}>
      <View style={styles.quotaRow}>
        {cupos.map(([tipo, q]) => (
          <View key={tipo} style={[styles.quotaChip, { backgroundColor: theme.surfaceInset, borderColor: theme.surfaceBorder }]}>
            <ThemedText type="small" style={{ color: theme.textMuted }}>
              {POST_TYPE_LABEL[tipo as TipoPublicacion]}: {q.limite === null ? 'no disponible' : `${q.saldo} de ${q.limite}`}
            </ThemedText>
          </View>
        ))}
      </View>
      {cupos.some(([, q]) => q.limite !== null) && (
        <ThemedText type="small" style={{ color: theme.textMuted }}>
          Cada rubro de una publicación usa 1 cupo. Se renuevan cada mes.
        </ThemedText>
      )}
    </View>
  );
}

function MyPostCard({ post, rubros }: { post: PostView; rubros: Rubro[] | null }) {
  const theme = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: theme.cardElevated, borderColor: theme.surfaceBorder }]}>
      <View style={styles.badgeRow}>
        <View style={[styles.badge, { backgroundColor: theme.accentSoft }]}>
          <ThemedText type="small" style={{ color: theme.accent, fontWeight: '700' }}>
            {POST_TYPE_LABEL[post.tipo]}
          </ThemedText>
        </View>
        {post.rubros.map((codigo) => (
          <View key={codigo} style={[styles.badge, { backgroundColor: theme.surfaceInset }]}>
            <ThemedText type="small" style={{ color: theme.textMuted }}>
              {rubroNombre(rubros, codigo)}
            </ThemedText>
          </View>
        ))}
      </View>
      <ThemedText style={[styles.title, { color: theme.textPrimary }]} numberOfLines={2}>
        {post.titulo}
      </ThemedText>
      <ThemedText type="small" style={{ color: theme.textMuted }}>
        {timeAgo(post.createdAt)}
      </ThemedText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Editar ${post.titulo}`}
        // Crear Publicación en modo edición (RN-PUB-02: editar no devuelve ni consume cupo).
        onPress={() => router.push({ pathname: '/publicacion/crear', params: { companyId: post.companyId, postId: post.id } })}
        style={[styles.editButton, { backgroundColor: theme.surfaceInset }]}>
        <SymbolView tintColor={theme.textPrimary} name={{ ios: 'pencil', android: 'edit', web: 'edit' }} size={14} />
        <ThemedText type="small" style={{ color: theme.textPrimary, fontWeight: '600' }}>
          Editar
        </ThemedText>
      </Pressable>
    </View>
  );
}

export default function MisPublicacionesScreen() {
  const { active } = useActiveCompany();
  // `key`: al cambiar la empresa activa se monta de nuevo, así no quedan a la vista publicaciones
  // ni cupos de la anterior, ni pisa los nuevos una respuesta suya que llegue tarde.
  return <MisPublicaciones key={active?.company.id} />;
}

function MisPublicaciones() {
  const theme = useTheme();
  const getToken = useAuthToken();
  const { active, error: companyError, reload: reloadCompany } = useActiveCompany();
  const companyId = active?.company.id;
  const [loadedPosts, setPosts] = useState<PostView[] | null>(null);
  const [postsError, setPostsError] = useState<string | null>(null);
  const [quota, setQuota] = useState<PostQuotaView | null>(null);
  const [quotaError, setQuotaError] = useState<string | null>(null);
  const { rubros: catalog } = useRubrosCatalog();

  // Sin empresa (`active === null`) no hay nada que pedir: lista vacía.
  const posts = active === null ? [] : loadedPosts;
  // Sin empresa activa todavía, lo que pudo fallar es la carga de empresas del provider.
  const error = active ? postsError : companyError;

  const loadQuota = useCallback(() => {
    if (!companyId) return;
    setQuotaError(null);
    getToken()
      .then((token) => {
        if (!token) throw new Error('No se pudo obtener la sesión.');
        return fetchPostQuota(companyId, token);
      })
      .then(setQuota)
      .catch((e: Error) => setQuotaError(e.message));
  }, [companyId, getToken]);

  const load = useCallback(() => {
    if (!companyId) return;
    loadQuota();
    getToken()
      .then((token) => {
        if (!token) throw new Error('No se pudo obtener la sesión.');
        return fetchPostsFeed({ companyId, limit: 50 }, token);
      })
      .then((feed) => {
        setPosts(feed.vista === 'COMPLETA' ? feed.items.filter((item) => item.companyId === companyId) : []);
        setPostsError(null);
      })
      .catch((e: Error) => setPostsError(e.message));
  }, [companyId, getToken, loadQuota]);

  // Al enfocar (no solo al montar): vuelve de Editar con los cambios ya guardados.
  useFocusEffect(load);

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
          <ThemedText type="smallBold" style={{ color: theme.textPrimary, fontSize: 17 }}>
            Mis publicaciones
          </ThemedText>
          <View style={styles.headerButton} />
        </View>

        {companyId && (
          <>
            <ThemedText type="small" style={{ color: theme.textMuted, paddingHorizontal: Spacing.three }}>
              Te quedan este mes
            </ThemedText>
            <QuotaRow quota={quota} error={quotaError} onRetry={loadQuota} />
          </>
        )}

        {error && (
          <Pressable onPress={active ? load : reloadCompany} accessibilityRole="button" accessibilityLabel="Reintentar">
            <ThemedText style={{ color: theme.textMuted, textAlign: 'center', marginTop: Spacing.three }}>
              {error} Toca para reintentar.
            </ThemedText>
          </Pressable>
        )}

        {!posts && !error && <ActivityIndicator color={theme.accent} style={styles.loading} />}

        {posts && (
          <FlatList
            data={posts}
            keyExtractor={(post) => post.id}
            accessible={false}
            contentContainerStyle={styles.list}
            ListEmptyComponent={
              <ThemedText style={{ color: theme.textMuted, textAlign: 'center', marginTop: Spacing.five }}>
                Todavía no publicaste nada.
              </ThemedText>
            }
            renderItem={({ item }) => <MyPostCard post={item} rubros={catalog} />}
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
  quota: {
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  quotaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  quotaChip: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: 6,
    borderWidth: 1,
  },
  list: {
    gap: Spacing.three,
    padding: Spacing.three,
  },
  card: {
    borderRadius: 12,
    borderWidth: 1,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  badge: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: 6,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
    alignSelf: 'flex-start',
    minHeight: 44,
    paddingHorizontal: Spacing.three,
    borderRadius: 8,
  },
});
