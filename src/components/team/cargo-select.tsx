import { useEffect, useState } from 'react';
import { useController, useForm, useWatch, type Control, type FieldValues } from 'react-hook-form';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { FormSelect } from '@/components/ui/form-select';
import { Spacing } from '@/constants/theme';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useTheme } from '@/hooks/use-theme';
import { fetchCargos, type Cargo, type CargoInput, type CargoOpcion, type CargosCatalog } from '@/utils/api';

/** Campos que `CargoSelect` necesita en el form: ids de nivel y área ('' = sin elegir). */
export type CargoFields = { cargoNivel: string; cargoArea: string };

let request: Promise<CargosCatalog> | null = null;

/** Catálogo GET /catalogs/cargos (niveles + áreas), un solo fetch compartido entre pantallas. `null`
 * mientras carga; listas vacías si falló (queda solo "Sin cargo", y el próximo mount reintenta). */
export function useCargosCatalog(): CargosCatalog | null {
  const getToken = useAuthToken();
  const [cargos, setCargos] = useState<CargosCatalog | null>(null);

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
        if (alive) setCargos({ niveles: [], areas: [] });
      },
    );
    return () => {
      alive = false;
    };
  }, [getToken]);

  return cargos;
}

/** Valores iniciales del form a partir del cargo actual (null → "Sin cargo"). */
export function cargoDefaults(actual: Cargo | null): CargoFields {
  return { cargoNivel: actual?.nivel.id ?? '', cargoArea: actual?.area?.id ?? '' };
}

/** Lo que va a la API. Sin nivel no hay área ("Sin cargo" = los dos null). */
export function resolveCargo({ cargoNivel, cargoArea }: CargoFields): CargoInput {
  return { cargoNivel: cargoNivel || null, cargoArea: (cargoNivel && cargoArea) || null };
}

/** Opciones del select con "qué incluye" + ejemplos en el ícono de info de cada una. */
const toOptions = (empty: string, items: CargoOpcion[]) => [
  { label: empty, value: '' },
  ...items.map((o) => ({
    label: o.nombre,
    value: o.id,
    description: o.ejemplos.length ? `${o.descripcion}\nEjemplos: ${o.ejemplos.join(', ')}` : o.descripcion,
  })),
];

/** Selector de cargo: Nivel (Gerente…) + Área opcional (Finanzas…), catálogo cerrado. El área solo se
 * elige con nivel; quitar el nivel la limpia. No es el rol de permisos (Administrador/Invitado). El form
 * que lo use tiene que tener los campos de `CargoFields`. */
export function CargoSelect<T extends FieldValues & CargoFields>({
  control,
  cargos,
  label = 'Cargo',
}: {
  control: Control<T>;
  cargos: CargosCatalog | null;
  label?: string;
}) {
  // ponytail: cast único — RHF no infiere que `T extends CargoFields` tiene los paths 'cargoNivel'/'cargoArea'.
  const fields = control as unknown as Control<CargoFields>;
  const nivel = useWatch({ control: fields, name: 'cargoNivel' });
  const { field: area } = useController({ control: fields, name: 'cargoArea' });
  // Sin opciones mientras carga, para que se vea el placeholder.
  const niveles = cargos ? toOptions('Sin cargo', cargos.niveles) : [];
  const areas = cargos ? toOptions('Sin área', cargos.areas) : [];

  return (
    <>
      <FormSelect
        control={fields}
        name="cargoNivel"
        label={label}
        options={niveles}
        enabled={cargos !== null}
        placeholder="Cargando cargos…"
        onChange={(value) => !value && area.onChange('')}
      />
      <FormSelect
        control={fields}
        name="cargoArea"
        label="Área (opcional)"
        options={areas}
        enabled={cargos !== null && !!nivel}
        placeholder="Cargando áreas…"
      />
    </>
  );
}

/** Edición inline del cargo de un miembro (Gestionar equipo). */
export function CargoEditor({
  current,
  onSave,
  onCancel,
}: {
  current: Cargo | null;
  onSave: (cargo: CargoInput) => Promise<void>;
  onCancel: () => void;
}) {
  const theme = useTheme();
  const cargos = useCargosCatalog();
  const { control, handleSubmit, formState } = useForm<CargoFields>({ defaultValues: cargoDefaults(current) });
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
