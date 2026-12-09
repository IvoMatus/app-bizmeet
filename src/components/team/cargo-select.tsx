import { useEffect, useState } from 'react';
import { useForm, useWatch, type Control, type FieldValues } from 'react-hook-form';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { FormInput } from '@/components/ui/form-input';
import { FormSelect } from '@/components/ui/form-select';
import { Spacing } from '@/constants/theme';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useTheme } from '@/hooks/use-theme';
import { fetchCargos } from '@/utils/api';

/** Mismo tope que el PATCH de cargo en api-bizmeet. */
export const CARGO_MAX = 80;
// Centinela, no el texto "Otro": el catálogo es del backend y podría traer un cargo con ese nombre.
const OTRO = '__otro__';

/** Campos que `CargoSelect` necesita en el form: la opción elegida y el texto libre de "Otro". */
export type CargoFields = { cargo: string; cargoOtro: string };

let request: Promise<string[]> | null = null;

/** Catálogo GET /catalogs/cargos, un solo fetch compartido entre pantallas. `null` mientras carga;
 * `[]` si falló (queda solo "Otro", y el próximo mount reintenta). */
export function useCargosCatalog(): string[] | null {
  const getToken = useAuthToken();
  const [cargos, setCargos] = useState<string[] | null>(null);

  useEffect(() => {
    let alive = true;
    request ??= getToken().then((token) => {
      if (!token) throw new Error('No se pudo obtener la sesión.');
      return fetchCargos(token);
    });
    request.then(
      (next) => alive && setCargos(next),
      () => {
        request = null;
        if (alive) setCargos([]);
      },
    );
    return () => {
      alive = false;
    };
  }, [getToken]);

  return cargos;
}

/** Valores iniciales para editar: null → "Sin cargo"; fuera del catálogo → "Otro" con ese texto. */
export function cargoDefaults(actual: string | null, cargos: string[]): CargoFields {
  if (!actual) return { cargo: '', cargoOtro: '' };
  return cargos.includes(actual) ? { cargo: actual, cargoOtro: '' } : { cargo: OTRO, cargoOtro: actual };
}

/** Lo que va a la API: el cargo elegido o el texto de "Otro"; null con "Sin cargo" (el PATCH lo borra,
 * al invitar no se manda). */
export function resolveCargo({ cargo, cargoOtro }: CargoFields): string | null {
  return (cargo === OTRO ? cargoOtro.trim() : cargo) || null;
}

/** Selector de cargo (CEO, CTO…): catálogo + "Otro" con texto libre. No es el rol de permisos
 * (Administrador/Invitado). El form que lo use tiene que tener los campos de `CargoFields`. */
export function CargoSelect<T extends FieldValues & CargoFields>({
  control,
  cargos,
  label = 'Cargo',
}: {
  control: Control<T>;
  cargos: string[] | null;
  label?: string;
}) {
  // ponytail: cast único — RHF no infiere que `T extends CargoFields` tiene los paths 'cargo'/'cargoOtro'.
  const fields = control as unknown as Control<CargoFields>;
  const elegido = useWatch({ control: fields, name: 'cargo' });
  // "Sin cargo" = '' (el valor inicial del form). Sin opciones mientras carga, para que se vea el placeholder.
  const options = cargos
    ? [{ label: 'Sin cargo', value: '' }, ...cargos.map((c) => ({ label: c, value: c })), { label: 'Otro', value: OTRO }]
    : [];

  return (
    <>
      <FormSelect
        control={fields}
        name="cargo"
        label={label}
        options={options}
        enabled={cargos !== null}
        placeholder="Cargando cargos…"
      />
      {elegido === OTRO && (
        <FormInput
          control={fields}
          name="cargoOtro"
          label="Escribe el cargo"
          placeholder="Ej.: Gerente de Alianzas"
          autoCapitalize="sentences"
          rules={{
            // Si el campo quedara registrado tras volver a una opción del catálogo, no bloquea el envío.
            validate: (texto, values) => {
              if (values.cargo !== OTRO) return true;
              if (!texto.trim()) return 'Escribe el cargo';
              return texto.trim().length <= CARGO_MAX || `Máximo ${CARGO_MAX} caracteres`;
            },
          }}
        />
      )}
    </>
  );
}

/** Edición inline del cargo de un miembro (Gestionar equipo). */
export function CargoEditor({
  current,
  onSave,
  onCancel,
}: {
  current: string | null;
  onSave: (cargo: string | null) => Promise<void>;
  onCancel: () => void;
}) {
  const cargos = useCargosCatalog();
  const theme = useTheme();
  // El form se monta con el catálogo ya cargado: los defaults dependen de él (¿está en la lista o es "Otro"?).
  if (!cargos) return <ActivityIndicator color={theme.accent} />;
  return <CargoEditorForm cargos={cargos} current={current} onSave={onSave} onCancel={onCancel} />;
}

function CargoEditorForm({
  cargos,
  current,
  onSave,
  onCancel,
}: {
  cargos: string[];
  current: string | null;
  onSave: (cargo: string | null) => Promise<void>;
  onCancel: () => void;
}) {
  const theme = useTheme();
  const { control, handleSubmit, formState } = useForm<CargoFields>({ defaultValues: cargoDefaults(current, cargos) });
  const save = handleSubmit((values) => onSave(resolveCargo(values)));

  return (
    <View style={styles.editor}>
      <CargoSelect control={control} cargos={cargos} />
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cancelar cambio de cargo"
          onPress={onCancel}
          style={({ pressed }) => [styles.textButton, { opacity: pressed ? 0.7 : 1 }]}>
          <ThemedText type="small" themeColor="textMuted">
            Cancelar
          </ThemedText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Guardar cargo"
          accessibilityState={{ disabled: formState.isSubmitting }}
          disabled={formState.isSubmitting}
          onPress={save}
          style={({ pressed }) => [
            styles.saveButton,
            { backgroundColor: theme.accent, opacity: formState.isSubmitting ? 0.5 : pressed ? 0.85 : 1 },
          ]}>
          <ThemedText type="small" style={{ color: theme.onButtonDark }}>
            Guardar cargo
          </ThemedText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  editor: { gap: Spacing.three },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: Spacing.two },
  textButton: { height: 40, paddingHorizontal: Spacing.two, alignItems: 'center', justifyContent: 'center' },
  saveButton: { height: 40, paddingHorizontal: Spacing.three, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
});
