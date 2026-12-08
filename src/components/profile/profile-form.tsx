import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { useState, type ReactElement, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Switch,
  View,
  type ImageSourcePropType,
  type TextInputProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ProfileIcon, type ProfileIconName } from '@/components/profile/profile-icons';
import { StatusPill, SectionCard } from '@/components/profile/profile-primitives';
import { ChipMultiSelect } from '@/components/ui/chip-multi-select';
import { OptionsSheet, type FormSelectOption } from '@/components/ui/form-select';
import { ThemedTextInput } from '@/components/ui/themed-text-input';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { withStableCacheKey } from '@/utils/image';

/** Header fijo de formulario: volver, eyebrow, título, subtítulo, avatar y acción a la derecha (los
 * opcionales se omiten si no vienen). */
export function EditTopBar({
  title,
  eyebrow,
  subtitle,
  avatar,
  action,
  onBack,
}: {
  title: string;
  eyebrow?: string;
  subtitle?: string;
  avatar?: ImageSourcePropType;
  action?: ReactNode;
  onBack?: () => void;
}) {
  const theme = useTheme();

  return (
    <SafeAreaView edges={['top']} style={{ backgroundColor: theme.navBackground }}>
      <View style={[styles.topBar, { borderBottomColor: theme.surfaceBorder }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Volver" onPress={onBack} style={styles.backButton}>
          <SymbolView name={{ ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' }} tintColor={theme.textPrimary} size={18} />
        </Pressable>
        <View style={styles.titleBlock}>
          {eyebrow && <ThemedText style={[styles.eyebrow, { color: theme.eyebrow }]}>{eyebrow}</ThemedText>}
          <ThemedText accessibilityRole="header" style={[styles.title, { color: theme.textPrimary }]}>
            {title}
          </ThemedText>
          {subtitle && (
            <ThemedText style={[styles.helper, { color: theme.textMuted }]} numberOfLines={1}>
              {subtitle}
            </ThemedText>
          )}
        </View>
        {avatar && (
          <Image source={withStableCacheKey(avatar)} style={[styles.avatar, { borderColor: theme.accent }]} contentFit="cover" />
        )}
        {action}
      </View>
    </SafeAreaView>
  );
}

/** Tarjeta de foto: avatar con botón de cámara, texto de ayuda y acciones. */
export function PhotoCard({
  avatar,
  onUpload,
  onRemove,
}: {
  avatar: ImageSourcePropType;
  onUpload?: () => void;
  onRemove?: () => void;
}) {
  const theme = useTheme();
  const avatarSize = 80;

  return (
    <SectionCard>
      <View style={styles.photoRow}>
        <View style={{ width: avatarSize, height: avatarSize }}>
          <Image
            source={withStableCacheKey(avatar)}
            accessibilityLabel="Fotografía de perfil"
            style={[styles.photoAvatar, { borderColor: theme.accent }]}
            contentFit="cover"
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cambiar fotografía"
            onPress={onUpload}
            style={[styles.cameraButton, { backgroundColor: theme.accent, borderColor: theme.surface }]}>
            <SymbolView name={{ ios: 'camera.fill', android: 'photo_camera', web: 'photo_camera' }} tintColor={theme.background} size={12} />
          </Pressable>
        </View>
        <View style={styles.photoText}>
          <ThemedText style={[styles.helper, { color: theme.textMuted }]}>
            JPG o PNG, máx. 5MB. Se muestra en tu credencial BizAInet y red empresarial.
          </ThemedText>
          <View style={styles.photoActions}>
            <Pressable
              accessibilityRole="button"
              onPress={onUpload}
              style={[styles.secondaryButton, { backgroundColor: theme.accentSoft }]}>
              <SymbolView name={{ ios: 'square.and.arrow.up', android: 'upload', web: 'upload' }} tintColor={theme.accent} size={12} />
              <ThemedText style={[styles.secondaryLabel, { color: theme.accent }]}>Subir imagen</ThemedText>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={onRemove} style={styles.textButton}>
              <SymbolView name={{ ios: 'trash', android: 'delete', web: 'delete' }} tintColor={theme.error} size={12} />
              <ThemedText style={[styles.secondaryLabel, { color: theme.error }]}>Eliminar</ThemedText>
            </Pressable>
          </View>
        </View>
      </View>
    </SectionCard>
  );
}

/** Sección del formulario: icono de acento (círculo o cuadrado), eyebrow/subtítulo opcionales, título,
 * acción opcional y línea separadora. `icon` acepta un nombre de ProfileIcon o un elemento ya armado
 * (p. ej. un SymbolView) — en ese caso el caller le pasa `theme.accent` como tinte. */
export function FormSection({
  icon,
  squareIcon,
  eyebrow,
  title,
  subtitle,
  action,
  children,
}: {
  icon: ProfileIconName | ReactElement;
  squareIcon?: boolean;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  const theme = useTheme();

  return (
    <SectionCard>
      <View style={[styles.sectionHeader, { borderBottomColor: theme.surfaceBorder }]}>
        <View style={[styles.sectionIcon, squareIcon && styles.sectionIconSquare, { backgroundColor: theme.accentSoft }]}>
          {typeof icon === 'string' ? <ProfileIcon name={icon} color={theme.accent} width={16} height={16} /> : icon}
        </View>
        <View style={styles.sectionTitleBlock}>
          {eyebrow && <ThemedText style={[styles.eyebrow, { color: theme.eyebrow }]}>{eyebrow}</ThemedText>}
          <ThemedText accessibilityRole="header" style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            {title}
          </ThemedText>
          {subtitle && <ThemedText style={[styles.helperSmall, { color: theme.textMuted }]}>{subtitle}</ThemedText>}
        </View>
        {action}
      </View>
      {children}
    </SectionCard>
  );
}

/** Campo de texto con label, requerido opcional, prefijo/ícono/badge, texto de ayuda y error (reemplaza a la
 * ayuda). Sin `label` no hay fila de label: pasar `accessibilityLabel` (p. ej. un textarea bajo el título de la card). */
export function FormField({
  label,
  value,
  onChangeText,
  required,
  helper,
  error,
  badge,
  editable = true,
  prefix,
  icon,
  multiline,
  ...inputProps
}: Omit<TextInputProps, 'value' | 'onChangeText'> & {
  label?: string;
  value: string;
  onChangeText?: (text: string) => void;
  required?: boolean;
  helper?: string;
  error?: string;
  badge?: ReactNode;
  editable?: boolean;
  prefix?: string;
  icon?: ProfileIconName | ReactElement;
}) {
  const theme = useTheme();

  return (
    <View style={styles.field}>
      {(label || badge) && (
        <View style={styles.fieldLabelRow}>
          <ThemedText style={[styles.fieldLabel, { color: theme.textMuted }]}>
            {label}
            {required && <ThemedText style={{ color: theme.error }}>*</ThemedText>}
          </ThemedText>
          {badge}
        </View>
      )}
      <View
        style={[
          styles.inputWrap,
          multiline && styles.inputWrapMultiline,
          {
            backgroundColor: editable ? theme.surfaceInset : theme.surfaceBorder,
            borderColor: error ? theme.error : theme.surfaceBorder,
          },
        ]}>
        {prefix && (
          <ThemedText style={[styles.prefix, { color: theme.textMuted, borderRightColor: theme.surfaceBorder }]}>
            {prefix}
          </ThemedText>
        )}
        {/* Sin width/height: tamaño intrínseco del SVG (los de profile-icons no conservan proporción). */}
        {typeof icon === 'string' ? <ProfileIcon name={icon} color={theme.accent} /> : icon}
        <ThemedTextInput
          value={value}
          onChangeText={onChangeText}
          editable={editable}
          multiline={multiline}
          placeholderTextColor={theme.textMuted}
          accessibilityLabel={label}
          accessibilityHint={error}
          style={[styles.input, multiline && styles.inputMultiline, { color: theme.textPrimary }]}
          {...inputProps}
        />
      </View>
      {error ? (
        <ThemedText style={[styles.helperSmall, { color: theme.error }]}>{error}</ThemedText>
      ) : (
        helper && <ThemedText style={[styles.helperSmall, { color: theme.textMuted }]}>{helper}</ThemedText>
      )}
    </View>
  );
}

/** Campo tipo select: muestra la opción elegida y un chevron; al tocarlo abre `OptionsSheet`. */
export function SelectField({
  label,
  required,
  options,
  value,
  onChange,
  placeholder = 'Seleccionar',
  error,
  disabled,
}: {
  label: string;
  required?: boolean;
  options: FormSelectOption<string>[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  error?: string;
  disabled?: boolean;
}) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const selectedLabel = options.find((o) => o.value === value)?.label ?? value;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityValue={{ text: selectedLabel || placeholder }}
      accessibilityHint={error}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => setOpen(true)}
      style={[styles.field, disabled && { opacity: 0.5 }]}>
      <ThemedText style={[styles.fieldLabel, { color: theme.textMuted }]}>
        {label}
        {required && <ThemedText style={{ color: theme.error }}>*</ThemedText>}
      </ThemedText>
      <View
        style={[styles.inputWrap, { backgroundColor: theme.surfaceInset, borderColor: error ? theme.error : theme.surfaceBorder }]}>
        <ThemedText
          style={[
            styles.input,
            { color: selectedLabel ? theme.textPrimary : theme.textMuted, paddingVertical: Spacing.two + Spacing.half },
          ]}>
          {selectedLabel || placeholder}
        </ThemedText>
        <SymbolView name={{ ios: 'chevron.down', android: 'expand_more', web: 'expand_more' }} tintColor={theme.textMuted} size={12} />
      </View>
      {error && <ThemedText style={[styles.helperSmall, { color: theme.error }]}>{error}</ThemedText>}
      {open && <OptionsSheet options={options} selected={value} onSelect={onChange} onClose={() => setOpen(false)} />}
    </Pressable>
  );
}

/** Selección múltiple con chips (idiomas), con el mismo label que el resto de los campos. */
export function MultiSelectField({
  label,
  required,
  options,
  value,
  onChange,
}: {
  label: string;
  required?: boolean;
  options: string[];
  value: string[];
  onChange: (value: string[]) => void;
}) {
  const theme = useTheme();

  return (
    <View style={styles.field}>
      <ThemedText style={[styles.fieldLabel, { color: theme.textMuted }]}>
        {label}
        {required && <ThemedText style={{ color: theme.error }}>*</ThemedText>}
      </ThemedText>
      <ChipMultiSelect options={options} value={value} onChange={onChange} />
    </View>
  );
}

/** Campo de contraseña enmascarada con "Actualizar" y barra de robustez (4/4 segmentos). */
export function PasswordField({ mask, strengthLabel, level = 4 }: { mask: string; strengthLabel: string; level?: number }) {
  const theme = useTheme();

  return (
    <View style={styles.field}>
      <View style={styles.fieldLabelRow}>
        <ThemedText style={[styles.fieldLabel, { color: theme.textMuted }]}>Contraseña de Acceso</ThemedText>
        <Pressable accessibilityRole="button" accessibilityLabel="Actualizar contraseña">
          <ThemedText style={[styles.secondaryLabel, { color: theme.accent }]}>Actualizar</ThemedText>
        </Pressable>
      </View>
      <View style={[styles.inputWrap, { backgroundColor: theme.surfaceInset, borderColor: theme.surfaceBorder }]}>
        <ThemedText style={[styles.input, styles.mono, { color: theme.textPrimary }]}>{mask}</ThemedText>
        <SymbolView name={{ ios: 'eye', android: 'visibility', web: 'visibility' }} tintColor={theme.textMuted} size={16} />
      </View>
      <View style={styles.strengthBar}>
        {[0, 1, 2, 3].map((i) => (
          <View
            key={i}
            style={[styles.strengthSegment, { backgroundColor: i < level ? theme.success : theme.surfaceBorder }]}
          />
        ))}
      </View>
      <ThemedText style={[styles.helperSmall, { color: theme.success }]}>{strengthLabel}</ThemedText>
    </View>
  );
}

/** Panel con switch (2FA). */
export function ToggleRow({
  label,
  description,
  value,
  onValueChange,
}: {
  label: string;
  description: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
}) {
  const theme = useTheme();

  return (
    <View style={[styles.toggleRow, { backgroundColor: theme.surfaceInset, borderColor: theme.surfaceBorder }]}>
      <View style={styles.toggleText}>
        <ThemedText style={[styles.fieldLabel, { color: theme.textPrimary }]}>{label}</ThemedText>
        <ThemedText style={[styles.helperSmall, { color: theme.textMuted }]}>{description}</ThemedText>
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        accessibilityLabel={label}
        trackColor={{ false: theme.surfaceBorder, true: theme.accent }}
      />
    </View>
  );
}

/** Aviso con icono de info (p. ej. correo SSO). */
export function InfoNote({ text }: { text: string }) {
  const theme = useTheme();

  return (
    <View style={styles.note}>
      <SymbolView name={{ ios: 'info.circle', android: 'info', web: 'info' }} tintColor={theme.textMuted} size={12} />
      <ThemedText style={[styles.helperSmall, { color: theme.textMuted, flex: 1 }]}>{text}</ThemedText>
    </View>
  );
}

/** Botón primario de ancho completo (acento). `disabled` lo atenúa y bloquea el toque; `loading` además
 * cambia el check por un spinner. */
export function SaveButton({
  label,
  onPress,
  disabled,
  loading,
}: {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  loading?: boolean;
}) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.saveButton,
        { backgroundColor: theme.accent, opacity: disabled || loading ? 0.5 : pressed ? 0.85 : 1 },
      ]}>
      {loading ? (
        <ActivityIndicator size="small" color={theme.background} />
      ) : (
        <SymbolView name={{ ios: 'checkmark', android: 'check', web: 'check' }} tintColor={theme.background} size={14} />
      )}
      <ThemedText style={[styles.saveLabel, { color: theme.background }]}>{label}</ThemedText>
    </Pressable>
  );
}

/** Botón secundario centrado con icono X. `outlined` lo enmarca (footer de acciones junto a SaveButton). */
export function DiscardButton({ label, onPress, outlined }: { label: string; onPress?: () => void; outlined?: boolean }) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.discardButton, outlined && [styles.discardOutlined, { borderColor: theme.surfaceBorder }]]}>
      <SymbolView name={{ ios: 'xmark', android: 'close', web: 'close' }} tintColor={theme.textMuted} size={12} />
      <ThemedText style={[styles.secondaryLabel, { color: theme.textMuted }]}>{label}</ThemedText>
    </Pressable>
  );
}

/** Estado de CURP / identificación: valor en mono + botón de re-validar. */
export function CurpField({ value, badgeLabel }: { value: string; badgeLabel: string }) {
  const theme = useTheme();

  return (
    <View style={styles.field}>
      <View style={styles.fieldLabelRow}>
        <ThemedText style={[styles.fieldLabel, { color: theme.textMuted }]}>CURP / Identificación Fiscal</ThemedText>
        <StatusPill label={badgeLabel} variant="success" />
      </View>
      <View style={styles.curpRow}>
        <View style={[styles.inputWrap, styles.curpInput, { backgroundColor: theme.surfaceInset, borderColor: theme.surfaceBorder }]}>
          <ThemedText style={[styles.input, styles.mono, { color: theme.textPrimary }]}>{value}</ThemedText>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Revalidar con RENAPO"
          style={[styles.revalidate, { backgroundColor: theme.accentSoft, borderColor: theme.accent }]}>
          <SymbolView name={{ ios: 'arrow.clockwise', android: 'refresh', web: 'refresh' }} tintColor={theme.accent} size={16} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + Spacing.half,
    borderBottomWidth: 1,
  },
  backButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: {
    flex: 1,
    gap: Spacing.half,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
  },
  photoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  photoAvatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 3,
  },
  cameraButton: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoText: {
    flex: 1,
    gap: Spacing.two,
  },
  photoActions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.two + Spacing.half,
    paddingVertical: Spacing.two,
    borderRadius: 8,
    minHeight: 36,
  },
  textButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 36,
  },
  secondaryLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  helper: {
    fontSize: 12,
    lineHeight: 18,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + Spacing.half,
    paddingBottom: Spacing.two + Spacing.half,
    borderBottomWidth: 1,
  },
  sectionIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionIconSquare: {
    borderRadius: 8,
  },
  sectionTitleBlock: {
    flex: 1,
    gap: Spacing.half,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  field: {
    gap: Spacing.one + Spacing.half,
  },
  fieldLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: Spacing.two + Spacing.half,
    minHeight: 44,
    gap: Spacing.two,
  },
  inputWrapMultiline: {
    alignItems: 'flex-start',
  },
  inputMultiline: {
    minHeight: 112,
    textAlignVertical: 'top',
  },
  prefix: {
    fontSize: 14,
    fontWeight: '600',
    paddingRight: Spacing.two,
    borderRightWidth: 1,
  },
  input: {
    flex: 1,
    fontSize: 14,
    paddingVertical: Spacing.two,
  },
  mono: {
    fontFamily: 'monospace',
    letterSpacing: 1,
  },
  helperSmall: {
    fontSize: 11,
    lineHeight: 16,
  },
  strengthBar: {
    flexDirection: 'row',
    gap: Spacing.one,
  },
  strengthSegment: {
    flex: 1,
    height: 4,
    borderRadius: 2,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: 12,
    borderWidth: 1,
  },
  toggleText: {
    flex: 1,
    gap: Spacing.half,
  },
  note: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.three,
    borderRadius: 12,
  },
  saveLabel: {
    fontSize: 15,
    fontWeight: '700',
  },
  discardButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    minHeight: 44,
  },
  discardOutlined: {
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: Spacing.three,
  },
  curpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  curpInput: {
    flex: 1,
  },
  revalidate: {
    width: 44,
    height: 44,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
