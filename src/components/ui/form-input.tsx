import {
  Host,
  TextInput,
  type TextInputProps as ExpoTextInputProps,
  type TextInputRef,
} from '@expo/ui';
import { semantics } from '@expo/ui/jetpack-compose/modifiers';
import { accessibilityLabel } from '@expo/ui/swift-ui/modifiers';
import { type Ref, type RefCallback } from 'react';
import { Platform, StyleSheet, View, type TextInput as RNTextInput } from 'react-native';
import {
  useController,
  type Control,
  type FieldPath,
  type FieldValues,
  type UseControllerProps,
} from 'react-hook-form';

import { ThemedText } from '@/components/themed-text';
import { ThemedTextInput } from '@/components/ui/themed-text-input';
import { interFontFamily, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

// @expo/ui's TextInput has no accessibilityLabel prop — it's a SwiftUI/Jetpack Compose
// view, not a standard RN host component. The `modifiers` escape hatch is the real way
// in, confirmed against @expo/ui 57.0.25's source (the version this bumped to; 57.0.20
// had no `contentDescription` on Android's `semantics` modifier at all).
function accessibilityModifiers(label?: string) {
  if (!label) return [];
  return Platform.OS === 'ios'
    ? [accessibilityLabel(label)]
    : [semantics({ contentDescription: label })];
}

// RHF needs the native ref to manage focus-on-error; callers need it to call
// `.focus()` (e.g. moving to the next field on the keyboard's "next"/"done" key).
function mergeRefs<T>(...refs: (Ref<T> | undefined)[]): RefCallback<T> {
  return (instance) => {
    for (const ref of refs) {
      if (typeof ref === 'function') ref(instance);
      else if (ref) (ref as { current: T | null }).current = instance;
    }
  };
}

export type FormInputProps<
  TFieldValues extends FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
> = Omit<ExpoTextInputProps, 'value' | 'defaultValue' | 'onChangeText' | 'onBlur' | 'ref'> & {
  control: Control<TFieldValues>;
  name: TName;
  label?: string;
  rules?: UseControllerProps<TFieldValues, TName>['rules'];
  ref?: Ref<TextInputRef>;
};

export function FormInput<
  TFieldValues extends FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
>({ control, name, label, rules, ref, ...inputProps }: FormInputProps<TFieldValues, TName>) {
  const theme = useTheme();
  const { field, fieldState } = useController({ control, name, rules });
  const { ref: fieldRef, value, onChange, onBlur } = field;
  const { modifiers: callerModifiers, ...restInputProps } = inputProps;
  const boxStyle = {
    backgroundColor: theme.card,
    borderColor: theme.border,
    borderWidth: 1,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  };

  return (
    <View style={styles.container}>
      {label && <ThemedText type="smallBold">{label}</ThemedText>}

      {restInputProps.secureTextEntry ? (
        // Contraseñas con el TextInput de RN: en Android el de @expo/ui (Compose) solo enmascara
        // el texto (PasswordVisualTransformation) y no expone KeyboardType.Password, así que el
        // teclado lo trataba como texto común y Gboard aprendía y sugería la contraseña. RN sí
        // marca TYPE_TEXT_VARIATION_PASSWORD (y en iOS usa el campo seguro nativo).
        <ThemedTextInput
          ref={mergeRefs<RNTextInput | TextInputRef>(fieldRef, ref)}
          defaultValue={value ?? ''}
          onChangeText={onChange}
          onBlur={onBlur}
          secureTextEntry
          autoCorrect={false}
          autoCapitalize="none"
          placeholder={restInputProps.placeholder}
          placeholderTextColor={theme.textSecondary}
          returnKeyType={restInputProps.returnKeyType}
          onSubmitEditing={(event) => restInputProps.onSubmitEditing?.(event.nativeEvent.text)}
          accessibilityLabel={label}
          // includeFontPadding: sin él Android le suma padding de fuente y el campo queda ~4dp más
          // alto que los de @expo/ui de al lado.
          style={[boxStyle, { color: theme.text, fontSize: 15, fontWeight: '400', includeFontPadding: false }]}
        />
      ) : (
        <Host matchContents={{ vertical: true }}>
          <TextInput
            // ponytail: uncontrolled (defaultValue + onChangeText) — @expo/ui's TextInput only
            // reflects external value changes via an ObservableState `value` prop. If this field
            // needs to react to form.reset()/setValue() after mount, switch to useNativeState and
            // sync it from field.value in a useEffect.
            ref={mergeRefs(fieldRef, ref)}
            defaultValue={value ?? ''}
            onChangeText={onChange}
            onBlur={onBlur}
            placeholderTextColor={theme.textSecondary}
            style={boxStyle}
            // Sin dato de Figma para el peso de los inputs — Regular (400), el default razonable
            // para texto editado. interFontFamily resuelve `fontFamily`, igual que ThemedText;
            // acá es manual porque @expo/ui's TextInput es una vista nativa (SwiftUI/Compose) y
            // no pasa por `StyleSheet.flatten` de RN.
            textStyle={{ color: theme.text, fontSize: 15, fontFamily: interFontFamily('400') }}
            modifiers={[...accessibilityModifiers(label), ...(callerModifiers ?? [])]}
            {...restInputProps}
          />
        </Host>
      )}

      {fieldState.error?.message && (
        <ThemedText type="small" themeColor="error">
          {fieldState.error.message}
        </ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.one,
  },
});
