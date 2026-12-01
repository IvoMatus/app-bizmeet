import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Pressable, StyleSheet, View } from 'react-native';
import { useFieldArray, type Control } from 'react-hook-form';

import { SocialGlyph } from '@/components/post/post-extras';
import { SOCIAL_MEDIA_LABEL, socialHandle } from '@/components/post/social-media-data';
import { StatusPill } from '@/components/profile/profile-primitives';
import { ThemedText } from '@/components/themed-text';
import { FormInput } from '@/components/ui/form-input';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  IMPACT_CAPTION_MAX,
  IMPACT_LABEL_MAX,
  IMPACT_METRICS_MAX,
  IMPACT_VALUE_MAX,
  SOCIAL_MEDIA_KEYS,
  type SocialMedia,
  type SocialMediaKey,
} from '@/utils/api';

/** Header de sección del form, igual al de "Activos Multimedia": ícono + título + algo a la derecha. */
function SectionHeader({ icon, title, right }: { icon: SymbolViewProps['name']; title: string; right?: React.ReactNode }) {
  const theme = useTheme();
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionHeaderLeft}>
        <SymbolView tintColor={theme.textPrimary} name={icon} size={18} />
        <ThemedText type="smallBold" accessibilityRole="header">
          {title}
        </ThemedText>
      </View>
      {right}
    </View>
  );
}

/**
 * Redes de la empresa que muestra la publicación (sin diseño en Figma: chips como los de rubros).
 * Solo lista las cargadas (la API rechaza las demás con 400). Opt-in: arranca sin ninguna.
 */
export function SocialMediaSelector({
  socialMedia,
  value,
  onChange,
}: {
  socialMedia: SocialMedia | undefined;
  value: SocialMediaKey[];
  onChange: (next: SocialMediaKey[]) => void;
}) {
  const theme = useTheme();
  const options = SOCIAL_MEDIA_KEYS.filter((key) => !!socialMedia?.[key]);
  // Sin redes cargadas no hay nada que elegir; "Editar empresa" todavía no tiene campos de redes en la app.
  if (options.length === 0) return null;
  const allSelected = options.every((key) => value.includes(key));
  // Siempre en el orden canónico, toque como se toque.
  const toggle = (key: SocialMediaKey) =>
    onChange(SOCIAL_MEDIA_KEYS.filter((k) => (k === key ? !value.includes(k) : value.includes(k))));

  return (
    <View style={styles.field}>
      <SectionHeader
        icon={{ ios: 'link', android: 'link', web: 'link' }}
        title="Canales y Redes Oficiales"
        right={
          options.length >= 2 && (
            <Pressable
              accessibilityRole="button"
              onPress={() => onChange(allSelected ? [] : options)}
              style={styles.textButton}>
              <ThemedText type="smallBold" style={{ color: theme.accentText }}>
                {allSelected ? 'Quitar todas' : 'Seleccionar todas'}
              </ThemedText>
            </Pressable>
          )
        }
      />
      <ThemedText type="small" style={{ color: theme.textMuted }}>
        Elegí qué redes de tu empresa se muestran en esta publicación. Los enlaces se toman siempre del perfil de empresa.
      </ThemedText>
      <View style={styles.chipsRow}>
        {options.map((key) => {
          const active = value.includes(key);
          return (
            <Pressable
              key={key}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: active }}
              accessibilityLabel={`${SOCIAL_MEDIA_LABEL[key]} (${socialHandle(key, socialMedia![key]!)})`}
              onPress={() => toggle(key)}
              style={[
                styles.chip,
                { backgroundColor: active ? theme.accent : theme.surfaceInset, borderColor: active ? theme.accent : theme.surfaceBorder },
              ]}>
              <SocialGlyph socialKey={key} size={14} color={active ? theme.screenBackground : undefined} />
              <ThemedText type="small" style={{ color: active ? theme.screenBackground : theme.textMuted }}>
                {SOCIAL_MEDIA_LABEL[key]}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export type ImpactMetricDraft = { label: string; value: string; caption: string };
export type ImpactMetricsValues = { impactMetrics: ImpactMetricDraft[] };

const notBlank = (v: string) => v.trim() !== '' || 'Requerido';
const maxLen = (value: number) => ({ value, message: `Máximo ${value} caracteres` });

/** "Métricas de Impacto" (Figma 2043:2492 claro / 2043:1303 oscuro): hasta 4, límites de `ImpactMetricDto`. */
export function ImpactMetricsEditor({ control }: { control: Control<ImpactMetricsValues> }) {
  const theme = useTheme();
  const { fields, append, remove } = useFieldArray({ control, name: 'impactMetrics' });
  const atMax = fields.length >= IMPACT_METRICS_MAX;

  return (
    <View style={styles.field}>
      <SectionHeader
        icon={{ ios: 'chart.bar.xaxis', android: 'bar_chart', web: 'bar_chart' }}
        title="Métricas de Impacto"
        right={<StatusPill variant="accent" label={`${fields.length} de ${IMPACT_METRICS_MAX} activas`} />}
      />
      <ThemedText type="small" style={{ color: theme.textMuted }}>
        Opcional. Resalta datos auditables para generar tracción inmediata con tomadores de decisiones corporativos.
      </ThemedText>

      {fields.map((field, index) => (
        // key = field.id: FormInput es no controlado, así al borrar una métrica las demás conservan su texto.
        <View key={field.id} style={[styles.metricCard, { backgroundColor: theme.surfaceInset, borderColor: theme.surfaceBorder }]}>
          <View style={styles.metricHeader}>
            <View style={styles.sectionHeaderLeft}>
              <View style={[styles.metricNumber, { backgroundColor: theme.accentSolid }]}>
                <ThemedText type="small" style={[styles.metricNumberText, { color: theme.onButtonDark }]}>
                  {index + 1}
                </ThemedText>
              </View>
              <ThemedText type="smallBold" style={{ color: theme.accentText }}>
                Métrica {index + 1}
              </ThemedText>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Eliminar métrica ${index + 1}`}
              onPress={() => remove(index)}
              style={styles.iconButton}>
              <SymbolView tintColor={theme.textMuted} name={{ ios: 'trash', android: 'delete', web: 'delete' }} size={18} />
            </Pressable>
          </View>
          {/* Figma pone nombre y dato lado a lado, pero "Nombre de la métrica*" no entra a 360dp: apilados. */}
          <FormInput
            control={control}
            name={`impactMetrics.${index}.label`}
            label="Nombre de la métrica*"
            placeholder="Ej. Eficiencia energética"
            maxLength={IMPACT_LABEL_MAX}
            rules={{ validate: notBlank, maxLength: maxLen(IMPACT_LABEL_MAX) }}
          />
          {/* ponytail: Figma pinta este input en verde (successSurface/successBorder); FormInput no expone fondo propio. */}
          <FormInput
            control={control}
            name={`impactMetrics.${index}.value`}
            label="Dato cuantitativo*"
            placeholder="Ej. -42%"
            maxLength={IMPACT_VALUE_MAX}
            rules={{ validate: notBlank, maxLength: maxLen(IMPACT_VALUE_MAX) }}
          />
          <FormInput
            control={control}
            name={`impactMetrics.${index}.caption`}
            label="Comentario corto / contexto"
            placeholder="Ej. Consumo vs. estándar de industria"
            maxLength={IMPACT_CAPTION_MAX}
            rules={{ maxLength: maxLen(IMPACT_CAPTION_MAX) }}
          />
        </View>
      ))}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={atMax ? `Máximo de ${IMPACT_METRICS_MAX} métricas alcanzado` : 'Agregar métrica'}
        accessibilityState={{ disabled: atMax }}
        disabled={atMax}
        // shouldFocus: false — el TextInput de @expo/ui en Android no implementa focus() (rechaza la promesa).
        onPress={() => append({ label: '', value: '', caption: '' }, { shouldFocus: false })}
        style={[styles.addButton, { borderColor: theme.surfaceBorder }]}>
        {!atMax && <SymbolView tintColor={theme.accentText} name={{ ios: 'plus.circle', android: 'add_circle', web: 'add_circle' }} size={18} />}
        <ThemedText type="smallBold" style={{ color: atMax ? theme.textMuted : theme.accentText }}>
          {atMax ? `Máximo de ${IMPACT_METRICS_MAX} métricas alcanzado` : 'Agregar métrica'}
        </ThemedText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: Spacing.two,
    marginTop: Spacing.three,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  sectionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    flexShrink: 1,
  },
  textButton: {
    minHeight: 44,
    justifyContent: 'center',
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: 9999,
    borderWidth: 1,
    minHeight: 44,
  },
  metricCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  metricHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  metricNumber: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.one,
  },
  metricNumberText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
  },
  iconButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -Spacing.two,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
    minHeight: 44,
    padding: Spacing.two + Spacing.one,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 12,
  },
});
