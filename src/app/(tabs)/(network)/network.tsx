import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { DirectoryCompanyCard, DirectoryCompanyCardSkeleton } from '@/components/network/directory-company-card';
import { SuggestedCompanies } from '@/components/network/suggested-companies';
import { ThemedText } from '@/components/themed-text';
import { Eyebrow } from '@/components/ui/eyebrow';
import { HighlightedTitle } from '@/components/ui/highlighted-title';
import { SearchField } from '@/components/ui/search-field';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { SkeletonGroup } from '@/components/ui/skeleton';
import { Spacing } from '@/constants/theme';
import { useActiveCompany } from '@/hooks/use-active-company';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useTheme } from '@/hooks/use-theme';
import { fetchCompanies, type CompanyPublicView, type DirectoryName, type DirectoryPage } from '@/utils/api';

const PAGE_SIZE = 20;

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Pestaña Red: Directorio de Empresas (Figma 2072:1055 / 2072:730), paginado como el muro. */
export default function RedScreen() {
  const theme = useTheme();
  const getToken = useAuthToken();
  const { active } = useActiveCompany();
  const companyId = active?.company.id;

  const [tab, setTab] = useState<'todas' | 'sugerencias'>('todas');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [data, setData] = useState<DirectoryPage | null>(null);
  // Total de la red sin filtro: el header no cambia mientras hay una búsqueda.
  const [networkTotal, setNetworkTotal] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  // Solo la última respuesta cuenta: una búsqueda vieja que llega tarde no pisa la nueva.
  const lastRequest = useRef(0);

  // Debounce de la búsqueda: vacía la lista (se ven los esqueletos) y vuelve a la página 1.
  useEffect(() => {
    const next = search.trim();
    if (next === query) return;
    const timer = setTimeout(() => {
      setData(null);
      setError(null);
      setLoadingMore(false);
      setQuery(next);
    }, 300);
    return () => clearTimeout(timer);
  }, [search, query]);

  const load = useCallback(
    (page: number) => {
      const request = ++lastRequest.current;
      return getToken()
        .then((token) => {
          if (!token) throw new Error('No se pudo obtener la sesión.');
          return fetchCompanies({ companyId, q: query, page, limit: PAGE_SIZE }, token);
        })
        .then((next) => {
          if (request !== lastRequest.current) return;
          setData((prev) =>
            prev && page > 1 && prev.vista === next.vista ? ({ ...next, items: [...prev.items, ...next.items] } as DirectoryPage) : next
          );
          setError(null);
          if (!query) setNetworkTotal(next.totalItems);
        })
        // Si falla con datos (más páginas o pull-to-refresh) la lista se queda: solo se ve el error.
        .catch((e: Error) => request === lastRequest.current && setError(e.message))
        .finally(() => request === lastRequest.current && setLoadingMore(false));
    },
    [companyId, query, getToken]
  );

  // active pasa de undefined (cargando) a null (perfil básico) o a un valor concreto.
  useEffect(() => {
    if (active !== undefined) load(1);
  }, [active, load]);

  function onEndReached() {
    if (data && data.page < data.totalPages && !loadingMore && !error) {
      setLoadingMore(true);
      load(data.page + 1);
    }
  }

  function onRefresh() {
    setRefreshing(true);
    load(1).finally(() => setRefreshing(false));
  }

  const loading = active === undefined || (!data && !error);
  const items: (CompanyPublicView | DirectoryName)[] = data?.items ?? [];
  // Perfil básico (sin empresa activa o con el pago pendiente): la API decide con `vista`.
  const basic = data?.vista === 'SOLO_NOMBRES';
  // Con datos y más páginas reintenta la siguiente; si no (o falló un pull-to-refresh), la primera.
  const retry = () => load(data && data.page < data.totalPages ? data.page + 1 : 1);
  const errorView = error ? (
    <Pressable onPress={retry} accessibilityRole="button" accessibilityLabel={`${error} Reintentar`}>
      <ThemedText style={[styles.message, { color: theme.textMuted }]}>{error} Toca para reintentar.</ThemedText>
    </Pressable>
  ) : null;

  const header = (
    <View style={styles.header}>
      <Eyebrow label="RED FEDERADA B2B" color={theme.accentText} />
      <HighlightedTitle text="Directorio de Empresas" highlight="Empresas" type="h1" />
      <ThemedText type="small" style={{ color: theme.textMuted }}>
        Red Corporativa B2B{networkTotal !== null ? ` • ${plural(networkTotal, 'organización', 'organizaciones')}` : ''}
      </ThemedText>
      {basic && (
        <View style={[styles.notice, { backgroundColor: theme.cardElevated, borderColor: theme.surfaceBorder }]}>
          <ThemedText type="small" style={{ color: theme.textBody }}>
            {active
              ? 'Hasta que se acredite el pago de tu empresa solo ves los nombres de las empresas de la red.'
              : 'Con perfil básico solo ves los nombres de las empresas de la red.'}
          </ThemedText>
          {/* Con empresa pendiente de pago el CTA es pagar: ya lo muestra el banner del header. */}
          {!active && (
            <Pressable
              accessibilityRole="link"
              accessibilityLabel="Crear empresa"
              hitSlop={Spacing.two}
              onPress={() => router.push('/empresa/crear')}>
              <ThemedText type="smallBold" style={{ color: theme.accentText }}>
                Crear empresa →
              </ThemedText>
            </Pressable>
          )}
        </View>
      )}
      <SearchField value={search} onChangeText={setSearch} placeholder="Buscar empresa por nombre..." />
      {data && (
        <ThemedText style={[styles.counter, { color: theme.textMuted }]}>
          Mostrando {items.length} de {plural(data.totalItems, 'empresa', 'empresas')}
        </ThemedText>
      )}
    </View>
  );

  // Sin empresa activa o con perfil básico no hay sugerencias: se cae a «todas».
  const showTabs = !!active && !basic;
  const current = showTabs ? tab : 'todas';

  return (
    <View style={[styles.screen, { backgroundColor: theme.screenBackground }]}>
      {showTabs && (
        <View style={styles.tabs}>
          <SegmentedControl
            accessibilityLabel="Vista del directorio"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'todas', label: 'Todas las Empresas' },
              {
                value: 'sugerencias',
                label: 'Sugerencias IA',
                icon: (
                  <SymbolView
                    name={{ ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' }}
                    size={16}
                    tintColor={tab === 'sugerencias' ? theme.onButtonDark : theme.textMuted}
                  />
                ),
              },
            ]}
          />
        </View>
      )}
      {current === 'sugerencias' && active ? (
        <SuggestedCompanies key={active.company.id} companyId={active.company.id} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(company) => company.id}
          contentContainerStyle={[styles.list, basic && styles.listBasic]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          onEndReachedThreshold={0.4}
          onEndReached={onEndReached}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={theme.accent}
              colors={[theme.accent]}
              progressBackgroundColor={theme.surface}
            />
          }
          ListHeaderComponent={header}
          ListEmptyComponent={
            loading ? (
              <SkeletonGroup label="Cargando empresas" style={styles.skeletons}>
                <DirectoryCompanyCardSkeleton />
                <DirectoryCompanyCardSkeleton />
                <DirectoryCompanyCardSkeleton />
              </SkeletonGroup>
            ) : (
              errorView || (
                <ThemedText style={[styles.message, { color: theme.textMuted }]}>
                  {query ? `No encontramos empresas para “${query}”.` : 'Todavía no hay empresas en tu red.'}
                </ThemedText>
              )
            )
          }
          ListFooterComponent={
            loadingMore ? <ActivityIndicator color={theme.accent} style={styles.footerLoading} /> : items.length > 0 ? errorView : null
          }
          renderItem={({ item }) =>
            basic ? (
              // Perfil básico: solo el nombre, sin card ni acceso a la ficha.
              <View style={[styles.basicRow, { backgroundColor: theme.surfaceInset }]}>
                <ThemedText style={{ color: theme.textPrimary }}>{item.name}</ThemedText>
              </View>
            ) : (
              <DirectoryCompanyCard company={item as CompanyPublicView} />
            )
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  tabs: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
  },
  list: {
    padding: Spacing.three,
    gap: Spacing.three,
  },
  listBasic: {
    gap: Spacing.two,
  },
  header: {
    gap: Spacing.two,
  },
  notice: {
    borderRadius: 8,
    borderWidth: 1,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  // 12/16 (mismo patrón que Eyebrow): no hay type de 12.
  counter: {
    fontSize: 12,
    lineHeight: 16,
  },
  skeletons: {
    gap: Spacing.three,
  },
  message: {
    textAlign: 'center',
    marginTop: Spacing.five,
  },
  basicRow: {
    borderRadius: 8,
    padding: Spacing.two + Spacing.one,
  },
  footerLoading: {
    marginVertical: Spacing.three,
  },
});
