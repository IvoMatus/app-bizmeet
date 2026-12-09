import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  useController,
  type Control,
  type FieldPath,
  type FieldValues,
  type UseControllerProps,
} from 'react-hook-form';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { SearchField } from '@/components/ui/search-field';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type FormSelectOption<TValue extends string | number> = {
  label: string;
  value: TValue;
  /** Texto de ayuda (p. ej. qué incluye un rubro): en la hoja aparece un ícono de info que lo despliega. */
  description?: string;
};

export type FormSelectProps<
  TFieldValues extends FieldValues,
  TValue extends string | number,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
> = {
  control: Control<TFieldValues>;
  name: TName;
  label?: string;
  options: FormSelectOption<TValue>[];
  enabled?: boolean;
  placeholder?: string;
  rules?: UseControllerProps<TFieldValues, TName>['rules'];
  /** Después de elegir un valor distinto al actual (p. ej. resetear un select dependiente). */
  onChange?: (value: TValue) => void;
};

/**
 * Custom dropdown, styled to match the app's card/border theme on every platform.
 * ponytail: replaces @expo/ui's Picker, which on Android renders an unstyled Material 3
 * dropdown with no color/border props — no escape hatch to match the design there.
 */
export function FormSelect<
  TFieldValues extends FieldValues,
  TValue extends string | number,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
>({
  control,
  name,
  label,
  options,
  enabled = true,
  placeholder = 'Seleccionar',
  rules,
  onChange,
}: FormSelectProps<TFieldValues, TValue, TName>) {
  const theme = useTheme();
  const { field, fieldState } = useController({ control, name, rules });
  const [open, setOpen] = useState(false);

  const selectedLabel = options.find((option) => option.value === field.value)?.label;

  return (
    <View style={styles.container}>
      {label && <ThemedText type="smallBold">{label}</ThemedText>}

      <Pressable
        disabled={!enabled}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: selectedLabel ?? placeholder }}
        accessibilityState={{ disabled: !enabled }}
      >
        <ThemedView type="card" style={[styles.trigger, { borderColor: theme.border }, !enabled && styles.disabled]}>
          <ThemedText themeColor={selectedLabel ? 'text' : 'textSecondary'}>
            {selectedLabel ?? placeholder}
          </ThemedText>
        </ThemedView>
      </Pressable>

      {/* ponytail: montado solo mientras `open` es true (en vez de un <Modal> siempre presente
          que alterna `visible`) — con varios FormSelect en la misma pantalla (tipo/formaJuridica/
          plan en Crear Empresa), un <Modal visible={false}> igual queda en el árbol con su propio
          Dialog nativo en Android, y el fade-out de ese Dialog puede solaparse un frame con la
          apertura del siguiente select, dejando ver contenido de fondo (el campo recién
          actualizado) a través del backdrop semitransparente — eso es el "salto" reportado, no
          un loop de render. Desmontar en vez de ocultar saca el fade-out (cierra al instante) y
          garantiza que nunca haya más de un Dialog de select vivo a la vez. */}
      {open && (
        <OptionsSheet
          options={options}
          selected={field.value}
          onSelect={(value) => {
            if (value === field.value) return;
            field.onChange(value);
            onChange?.(value);
          }}
          onClose={() => setOpen(false)}
        />
      )}

      {fieldState.error?.message && (
        <ThemedText type="small" themeColor="error">
          {fieldState.error.message}
        </ThemedText>
      )}
    </View>
  );
}

// ponytail: umbral fijo — con pocas opciones el buscador sobra.
const SEARCH_MIN_OPTIONS = 10;
/** Para buscar sin distinguir mayúsculas ni acentos. */
export const fold = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Hoja inferior con la lista de opciones (radio); con muchas opciones suma un buscador (ignora
 * mayúsculas y acentos). Montarla solo mientras está abierta — ver el
 * comment de arriba en `FormSelect`. También la usa `SelectField` de Editar perfil (sin react-hook-form). */
export function OptionsSheet<TValue extends string | number>({
  options,
  selected,
  onSelect,
  onClose,
}: {
  options: FormSelectOption<TValue>[];
  selected: TValue | undefined;
  onSelect: (value: TValue) => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState<TValue | null>(null);
  const searchable = options.length >= SEARCH_MIN_OPTIONS;
  const visible = query ? options.filter((option) => fold(option.label).includes(fold(query))) : options;

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={[styles.backdrop, { backgroundColor: theme.modalBackdrop }]} onPress={onClose}>
        <Pressable onPress={() => {}}>
          <SafeAreaView
            edges={['bottom']}
            style={[styles.sheet, searchable && styles.sheetSearchable, { backgroundColor: theme.card, borderColor: theme.border }]}>
            {searchable && (
              <View style={styles.search}>
                <SearchField value={query} onChangeText={setQuery} placeholder="Buscar" />
              </View>
            )}
            <FlatList
              data={visible}
              keyboardShouldPersistTaps="handled"
              ListEmptyComponent={
                <ThemedText themeColor="textMuted" style={styles.option}>
                  Sin resultados
                </ThemedText>
              }
              keyExtractor={(item) => String(item.value)}
              extraData={expanded}
              renderItem={({ item }) => (
                <View>
                  <View style={styles.optionRow}>
                    <Pressable
                      onPress={() => {
                        onSelect(item.value);
                        onClose();
                      }}
                      style={[styles.option, styles.optionLabel]}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: item.value === selected }}
                      accessibilityLabel={item.label}>
                      <ThemedText themeColor={item.value === selected ? 'accent' : 'text'}>{item.label}</ThemedText>
                    </Pressable>
                    {item.description && (
                      <Pressable
                        onPress={() => setExpanded((current) => (current === item.value ? null : item.value))}
                        style={styles.info}
                        accessibilityRole="button"
                        accessibilityLabel={`Qué incluye ${item.label}`}
                        accessibilityState={{ expanded: expanded === item.value }}>
                        <SymbolView name={{ ios: 'info.circle', android: 'info', web: 'info' }} tintColor={theme.textMuted} size={18} />
                      </Pressable>
                    )}
                  </View>
                  {expanded === item.value && (
                    <ThemedText type="small" themeColor="textMuted" style={styles.description}>
                      {item.description}
                    </ThemedText>
                  )}
                </View>
              )}
            />
          </SafeAreaView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.one,
  },
  disabled: {
    opacity: 0.5,
  },
  trigger: {
    borderRadius: Spacing.two,
    borderWidth: 1,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: Spacing.four,
    borderTopRightRadius: Spacing.four,
    borderWidth: 1,
    maxHeight: '60%',
    // ponytail: fixed floor, not content-aware (e.g. 3 rows) — a 1-option list (today's
    // placeholder país/comuna data) would otherwise shrink the sheet to a single barely-visible
    // row. Revisit if a sheet ever needs to look cramped with 4+ real options.
    minHeight: 220,
    paddingVertical: Spacing.two,
  },
  // Alto fijo con buscador: si se achicara al filtrar, quedaría tapado por el teclado (anclada abajo).
  sheetSearchable: {
    height: '60%',
  },
  search: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.two,
  },
  option: {
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  optionLabel: {
    flex: 1,
  },
  info: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.two,
  },
  description: {
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.three,
  },
});
