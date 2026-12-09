import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { useRubrosCatalog } from '@/components/post/use-rubros-catalog';
import { SelectField } from '@/components/profile/profile-form';
import { SectionCard, StatusPill } from '@/components/profile/profile-primitives';
import { ThemedText } from '@/components/themed-text';
import { fold } from '@/components/ui/form-select';
import { ThemedTextInput } from '@/components/ui/themed-text-input';
import { Spacing } from '@/constants/theme';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useTheme } from '@/hooks/use-theme';
import { fetchProductos, type Producto, type ProductoRef } from '@/utils/api';
import type { GalleryPhoto } from '@/utils/company-api';

const BUILDING_SYMBOL = { ios: 'building.2', android: 'business', web: 'business' } as const;

/** Pastilla "✓ Guardar" del header de Editar Empresa (mismo handler que el botón del footer). */
export function HeaderSaveButton({ onPress, disabled, loading }: { onPress: () => void; disabled?: boolean; loading?: boolean }) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Guardar"
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [
        styles.headerPill,
        { backgroundColor: theme.accent, opacity: disabled || loading ? 0.5 : pressed ? 0.85 : 1 },
      ]}>
      {loading ? (
        <ActivityIndicator size="small" color={theme.background} />
      ) : (
        <SymbolView name={{ ios: 'checkmark', android: 'check', web: 'check' }} tintColor={theme.background} size={12} />
      )}
      <ThemedText style={[styles.buttonLabel, { color: theme.background }]}>Guardar</ThemedText>
    </Pressable>
  );
}

/** Card "Logotipo Oficial": preview de 52px y subida inmediata. Sin borrar: el backend no tiene ese endpoint. */
export function LogoCard({ logoUrl, uploading, onUpload }: { logoUrl: string | null; uploading: boolean; onUpload: () => void }) {
  const theme = useTheme();

  return (
    <SectionCard>
      <View style={styles.logoHeader}>
        <View style={styles.flex}>
          <ThemedText accessibilityRole="header" style={[styles.cardTitle, { color: theme.textPrimary }]}>
            Logotipo Oficial
          </ThemedText>
          <ThemedText style={[styles.helper, { color: theme.textMuted }]}>PNG o JPG (máx. 5MB)</ThemedText>
        </View>
        <StatusPill label="Recomendado 512×512" variant="accent" />
      </View>
      <View style={[styles.logoBox, { backgroundColor: theme.surfaceInset, borderColor: theme.surfaceBorder }]}>
        {logoUrl ? (
          <Image source={{ uri: logoUrl }} accessibilityLabel="Logotipo actual" style={styles.logo} contentFit="cover" />
        ) : (
          <View style={[styles.logo, styles.center, { backgroundColor: theme.accentSoft }]}>
            <SymbolView name={BUILDING_SYMBOL} tintColor={theme.accent} size={20} />
          </View>
        )}
        <View style={[styles.flex, styles.logoActions]}>
          <ThemedText style={[styles.fieldLabel, { color: theme.textPrimary }]}>
            {logoUrl ? 'Logotipo actual' : 'Sin logotipo'}
          </ThemedText>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: uploading, busy: uploading }}
            disabled={uploading}
            onPress={onUpload}
            style={({ pressed }) => [
              styles.uploadButton,
              { backgroundColor: theme.accent, opacity: uploading ? 0.5 : pressed ? 0.85 : 1 },
            ]}>
            {uploading ? (
              <ActivityIndicator size="small" color={theme.background} />
            ) : (
              <SymbolView name={{ ios: 'square.and.arrow.up', android: 'upload', web: 'upload' }} tintColor={theme.background} size={12} />
            )}
            <ThemedText style={[styles.buttonLabel, { color: theme.background }]}>Subir nueva imagen</ThemedText>
          </Pressable>
        </View>
      </View>
    </SectionCard>
  );
}

/** Rubro de la empresa (Crear y Editar Empresa): select del catálogo cerrado, con "qué incluye" por opción. */
export function RubroSelectField({ value, onChange, error }: { value: string; onChange: (codigo: string) => void; error?: string }) {
  const theme = useTheme();
  const { rubros, error: catalogError, reload } = useRubrosCatalog();
  const options = (rubros ?? []).map((r) => ({ label: r.nombre, value: r.codigo, description: r.descripcion }));

  return (
    <View>
      <SelectField
        label="Rubro"
        required
        options={options}
        // Sin catálogo muestra el placeholder, no el código crudo.
        value={rubros ? value : ''}
        onChange={onChange}
        disabled={!rubros}
        placeholder={rubros ? 'Seleccionar' : catalogError ? 'No se pudo cargar el catálogo de rubros' : 'Cargando rubros…'}
        error={error}
      />
      {catalogError && !rubros && (
        <Pressable accessibilityRole="button" accessibilityLabel="Reintentar cargar rubros" onPress={reload} style={styles.retry}>
          <ThemedText style={[styles.buttonLabel, { color: theme.accentText }]}>Reintentar</ThemedText>
        </Pressable>
      )}
    </View>
  );
}

let productosRequest: Promise<Producto[]> | null = null;

/** GET /catalogs/productos (~250 ítems): un solo fetch compartido entre campos y pantallas. Si falla,
 * `retry` vuelve a pedirlo. */
function useProductosCatalog() {
  const getToken = useAuthToken();
  const [productos, setProductos] = useState<Producto[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    productosRequest ??= getToken().then((token) => {
      if (!token) throw new Error('No se pudo obtener la sesión.');
      return fetchProductos(token);
    });
    productosRequest.then(
      (next) => alive && setProductos(next),
      () => {
        productosRequest = null;
        if (alive) setFailed(true);
      },
    );
    return () => {
      alive = false;
    };
  }, [getToken, attempt]);

  const retry = () => {
    setFailed(false);
    setAttempt((n) => n + 1);
  };
  return { productos, failed, retry };
}

const MIN_QUERY = 3;
// ponytail: tope fijo de sugerencias — con 3+ letras sobre ~250 ítems rara vez hay más.
const MAX_SUGGESTIONS = 8;

/**
 * Lista editable de chips (¿Qué ofrecemos? / ¿Qué buscamos?) sobre el diccionario de productos: tocar
 * un chip lo quita; el campo punteado busca desde 3 letras (sin distinguir mayúsculas ni acentos) y
 * tocar una sugerencia la agrega. Catálogo cerrado: no se agrega texto libre. ≤`max` ítems (mismo tope
 * que el PATCH). `onSuggestionsShow` recibe el bloque buscador+sugerencias cuando van a aparecer
 * sugerencias: la pantalla lo scrollea arriba para que no queden tapadas por el teclado y el footer.
 */
export function TagListField({
  items,
  onChange,
  max,
  addLabel,
  colors,
  onSuggestionsShow,
}: {
  items: ProductoRef[];
  onChange: (items: ProductoRef[]) => void;
  max: number;
  addLabel: string;
  colors: { bg: string; border: string; fg: string };
  onSuggestionsShow: (search: View) => void;
}) {
  const theme = useTheme();
  const { productos, failed, retry } = useProductosCatalog();
  const searchRef = useRef<View>(null);
  const [draft, setDraft] = useState('');
  const query = fold(draft.trim());
  const suggestions =
    productos && query.length >= MIN_QUERY
      ? productos
          .filter((p) => !items.some((i) => i.id === p.id) && fold(p.nombre).includes(query))
          .slice(0, MAX_SUGGESTIONS)
      : [];

  function changeDraft(text: string) {
    // Al cruzar las 3 letras (también tras agregar uno: los chips nuevos bajan el buscador).
    if (query.length < MIN_QUERY && fold(text.trim()).length >= MIN_QUERY && searchRef.current) onSuggestionsShow(searchRef.current);
    setDraft(text);
  }

  function add({ id, nombre }: Producto) {
    onChange([...items, { id, nombre }]);
    setDraft('');
  }


  return (
    <View style={styles.tagList}>
      {items.length > 0 && (
        <View style={styles.chips}>
          {items.map((item) => (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={`Quitar ${item.nombre}`}
              hitSlop={{ top: 8, bottom: 8 }}
              onPress={() => onChange(items.filter((i) => i.id !== item.id))}
              style={[styles.chip, { backgroundColor: colors.bg, borderColor: colors.border }]}>
              <ThemedText style={[styles.chipLabel, { color: colors.fg }]}>{item.nombre}</ThemedText>
              <SymbolView name={{ ios: 'xmark', android: 'close', web: 'close' }} tintColor={colors.fg} size={10} />
            </Pressable>
          ))}
        </View>
      )}
      {items.length < max &&
        (failed ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Reintentar cargar el catálogo" onPress={retry} style={styles.addButton}>
            <ThemedText style={[styles.helper, { color: theme.textMuted }]}>
              No se pudo cargar el catálogo.{' '}
              <ThemedText style={[styles.buttonLabel, { color: theme.accentText }]}>Reintentar</ThemedText>
            </ThemedText>
          </Pressable>
        ) : (
          <View ref={searchRef}>
            <View style={[styles.dashed, styles.addRow, { borderColor: theme.accent, opacity: productos ? 1 : 0.5 }]}>
              <SymbolView name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }} tintColor={theme.accent} size={14} />
              <ThemedTextInput
                value={draft}
                onChangeText={changeDraft}
                editable={productos !== null}
                autoCorrect={false}
                returnKeyType="search"
                placeholder={productos ? addLabel : 'Cargando catálogo…'}
                placeholderTextColor={theme.accentText}
                accessibilityLabel={addLabel}
                accessibilityHint={`Escribe al menos ${MIN_QUERY} letras para ver sugerencias`}
                style={[styles.addInput, { color: theme.textPrimary }]}
              />
            </View>
            {query.length > 0 && query.length < MIN_QUERY && (
              <ThemedText style={[styles.helper, styles.hint, { color: theme.textMuted }]}>
                Escribe al menos {MIN_QUERY} letras
              </ThemedText>
            )}
            {query.length >= MIN_QUERY && productos && (
              <View style={[styles.suggestions, { borderColor: theme.surfaceBorder, backgroundColor: theme.surfaceInset }]}>
                {suggestions.length === 0 ? (
                  <ThemedText style={[styles.helper, styles.empty, { color: theme.textMuted }]}>Sin resultados</ThemedText>
                ) : (
                  suggestions.map((p) => (
                    <Pressable
                      key={p.id}
                      accessibilityRole="button"
                      accessibilityLabel={`Agregar ${p.nombre}`}
                      onPress={() => add(p)}
                      style={({ pressed }) => [styles.suggestion, pressed && { backgroundColor: theme.accentSoft }]}>
                      <ThemedText type="small" style={{ color: theme.textPrimary }}>
                        {p.nombre}
                      </ThemedText>
                    </Pressable>
                  ))
                )}
              </View>
            )}
          </View>
        ))}
    </View>
  );
}

/** Galería de Referencia: grilla de 2 columnas con tacho por foto y celda punteada para subir otra. */
export function GalleryGrid({
  fotos,
  max,
  uploading,
  onAdd,
  onRemove,
}: {
  fotos: GalleryPhoto[];
  max: number;
  uploading: boolean;
  onAdd: () => void;
  onRemove: (foto: GalleryPhoto) => void;
}) {
  const theme = useTheme();

  return (
    <View style={styles.grid}>
      {fotos.map((foto, index) => (
        <View key={foto.id} style={[styles.cell, { backgroundColor: theme.surfaceInset }]}>
          <Image source={{ uri: foto.url }} accessibilityLabel={`Foto ${index + 1} de la galería`} style={styles.fill} contentFit="cover" />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Eliminar foto ${index + 1}`}
            hitSlop={6}
            onPress={() => onRemove(foto)}
            style={[styles.trash, { backgroundColor: theme.surface, borderColor: theme.surfaceBorder }]}>
            <SymbolView name={{ ios: 'trash', android: 'delete', web: 'delete' }} tintColor={theme.error} size={14} />
          </Pressable>
        </View>
      ))}
      {fotos.length < max && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Subir foto"
          accessibilityState={{ disabled: uploading, busy: uploading }}
          disabled={uploading}
          onPress={onAdd}
          style={[styles.cell, styles.dashed, styles.center, { borderColor: theme.accent, backgroundColor: theme.surfaceInset }]}>
          {uploading ? (
            <ActivityIndicator color={theme.accent} />
          ) : (
            <SymbolView name={{ ios: 'plus', android: 'add', web: 'add' }} tintColor={theme.accent} size={18} />
          )}
          <ThemedText style={[styles.buttonLabel, { color: theme.accentText }]}>Subir foto</ThemedText>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  fill: {
    width: '100%',
    height: '100%',
  },
  headerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    minHeight: 32,
    paddingHorizontal: Spacing.two + Spacing.half,
    borderRadius: 9999,
  },
  buttonLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  helper: {
    fontSize: 12,
    lineHeight: 18,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  logoHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  logoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: 12,
    borderWidth: 1,
  },
  logo: {
    width: 52,
    height: 52,
    borderRadius: 12,
  },
  logoActions: {
    gap: Spacing.two,
    alignItems: 'flex-start',
  },
  uploadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 36,
    paddingHorizontal: Spacing.three,
    borderRadius: 8,
  },
  tagList: {
    gap: Spacing.two + Spacing.half,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  chip: {
    // Los nombres del diccionario pueden ser largos: el chip no pasa del ancho de la card y el texto baja de línea.
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one + Spacing.half,
    minHeight: 32,
    paddingHorizontal: Spacing.two + Spacing.half,
    borderRadius: 9999,
    borderWidth: 1,
  },
  chipLabel: {
    flexShrink: 1,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '500',
  },
  dashed: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 12,
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 44,
    paddingHorizontal: Spacing.three,
  },
  addInput: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    paddingVertical: Spacing.two,
  },
  addButton: {
    minHeight: 44,
    justifyContent: 'center',
  },
  hint: {
    marginTop: Spacing.one,
  },
  suggestions: {
    marginTop: Spacing.one,
    borderWidth: 1,
    borderRadius: 12,
    overflow: 'hidden',
  },
  empty: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + Spacing.half,
  },
  suggestion: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  retry: {
    alignSelf: 'flex-start',
    minHeight: 44,
    justifyContent: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: Spacing.two,
  },
  cell: {
    width: '48.5%',
    aspectRatio: 4 / 3,
    borderRadius: 12,
    overflow: 'hidden',
    gap: Spacing.one,
  },
  trash: {
    position: 'absolute',
    top: Spacing.two,
    right: Spacing.two,
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
