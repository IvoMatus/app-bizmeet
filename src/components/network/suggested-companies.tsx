import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { DirectoryCompanyCard, DirectoryCompanyCardSkeleton } from '@/components/network/directory-company-card';
import { ThemedText } from '@/components/themed-text';
import { Eyebrow } from '@/components/ui/eyebrow';
import { HighlightedTitle } from '@/components/ui/highlighted-title';
import { SkeletonGroup } from '@/components/ui/skeleton';
import { Spacing } from '@/constants/theme';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useTheme } from '@/hooks/use-theme';
import { COMPANY_NOT_AVAILABLE, fetchCompany, type CompanyPublicView } from '@/utils/api';

// ponytail: mock de demo (ids de biz-dev: Trackeable y Global HAP). TODO: reemplazar por GET de sugerencias
// cuando exista el endpoint; en otros entornos estos ids dan 404 y la lista queda vacía.
const SUGGESTED_IDS = ['6af53352c85aa245881694b9', '6afbb1a0da5f6466254ea56e'];

/** Pestaña «Sugerencias IA» de Red (Figma 2072:362). Una empresa nunca se sugiere a sí misma. */
export function SuggestedCompanies({ companyId }: { companyId: string }) {
  const theme = useTheme();
  const getToken = useAuthToken();
  const [items, setItems] = useState<CompanyPublicView[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  // Solo la última carga cuenta: si cambia la empresa activa, la respuesta vieja no pisa la nueva.
  const lastRequest = useRef(0);

  const load = useCallback(() => {
    const request = ++lastRequest.current;
    return getToken()
      .then((token) => {
        if (!token) throw new Error('No se pudo obtener la sesión.');
        const ids = SUGGESTED_IDS.filter((id) => id !== companyId);
        return Promise.allSettled(ids.map((id) => fetchCompany(id, token, companyId)));
      })
      .then((results) => {
        // 404 (fuera de alcance o bloqueada) se omite; cualquier otro error muestra el reintento.
        const failed = results.find(
          (r): r is PromiseRejectedResult => r.status === 'rejected' && (r.reason as Error).message !== COMPANY_NOT_AVAILABLE,
        );
        if (failed) throw failed.reason;
        if (request !== lastRequest.current) return;
        setItems(results.flatMap((r) => (r.status === 'fulfilled' && 'industry' in r.value ? [r.value] : [])));
        setError(null);
      })
      .catch((e: Error) => request === lastRequest.current && setError(e.message));
  }, [companyId, getToken]);

  // La pantalla monta el componente con `key={companyId}`: al cambiar de empresa arranca de cero (esqueletos).
  useEffect(() => {
    load();
  }, [load]);

  function onRefresh() {
    setRefreshing(true);
    load().finally(() => setRefreshing(false));
  }

  // Si falla un pull-to-refresh con datos, la lista se queda y el error va al pie (como el directorio).
  const errorView = error ? (
    <Pressable onPress={onRefresh} accessibilityRole="button" accessibilityLabel={`${error} Reintentar`}>
      <ThemedText style={[styles.message, { color: theme.textMuted }]}>{error} Toca para reintentar.</ThemedText>
    </Pressable>
  ) : null;

  return (
    <FlatList
      data={items ?? []}
      keyExtractor={(company) => company.id}
      contentContainerStyle={styles.list}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={theme.accent}
          colors={[theme.accent]}
          progressBackgroundColor={theme.surface}
        />
      }
      ListHeaderComponent={
        <View style={styles.header}>
          <Eyebrow label="MOTOR DE COINCIDENCIA PREDICTIVA IA" color={theme.accentText} />
          {/* Palabra destacada provisoria: no se pudo verificar en Figma. */}
          <HighlightedTitle text="Empresas Sugeridas para Ti" highlight="Sugeridas" type="h1" />
          <ThemedText type="small" style={{ color: theme.textMuted }}>
            Emparejamos tus servicios y requerimientos con organizaciones de la red.
          </ThemedText>
        </View>
      }
      ListEmptyComponent={
        errorView ??
        (!items ? (
          <SkeletonGroup label="Cargando sugerencias" style={styles.skeletons}>
            <DirectoryCompanyCardSkeleton />
            <DirectoryCompanyCardSkeleton />
          </SkeletonGroup>
        ) : (
          <ThemedText style={[styles.message, { color: theme.textMuted }]}>Todavía no hay sugerencias para tu empresa.</ThemedText>
        ))
      }
      ListFooterComponent={items?.length ? errorView : null}
      renderItem={({ item }) => <DirectoryCompanyCard company={item} />}
    />
  );
}

const styles = StyleSheet.create({
  list: {
    padding: Spacing.three,
    gap: Spacing.three,
  },
  header: {
    gap: Spacing.two,
  },
  skeletons: {
    gap: Spacing.three,
  },
  message: {
    textAlign: 'center',
    marginTop: Spacing.five,
  },
});
