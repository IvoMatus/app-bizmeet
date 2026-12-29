import { Pressable, StyleSheet, View } from 'react-native';
import { SymbolView } from 'expo-symbols';

import { ThemedText } from '@/components/themed-text';
import { ProfileIcon } from '@/components/profile/profile-icons';
import { StatusPill } from '@/components/profile/profile-primitives';
import { ProfileData } from '@/components/profile/profile-data';
import { PersonAvatar } from '@/components/ui/avatar';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Avatar circular con anillo de acento. `verified` agrega el badge verde; `onCameraPress` el botón de cámara. */
export function ProfileAvatar({
  uri,
  size = 80,
  verified,
  onCameraPress,
}: {
  /** null = sin foto: silueta genérica. */
  uri: string | null;
  size?: number;
  verified?: boolean;
  onCameraPress?: () => void;
}) {
  const theme = useTheme();
  const badge = Math.round(size * 0.3);

  return (
    <View style={{ width: size, height: size }}>
      <PersonAvatar
        uri={uri}
        size={size}
        accessibilityLabel="Foto de perfil"
        ring={{ width: 3, color: theme.accent }}
      />
      {verified && (
        <View
          style={[
            styles.verifiedBadge,
            { width: badge, height: badge, borderRadius: badge / 2, backgroundColor: theme.success, borderColor: theme.surface },
          ]}>
          <ProfileIcon name="verified" color={theme.background} width={badge * 0.6} height={badge * 0.6} />
        </View>
      )}
      {onCameraPress && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cambiar fotografía"
          onPress={onCameraPress}
          style={[styles.cameraButton, { backgroundColor: theme.accent, borderColor: theme.surface }]}>
          <SymbolView name={{ ios: 'camera.fill', android: 'photo_camera', web: 'photo_camera' }} tintColor={theme.background} size={14} />
        </Pressable>
      )}
    </View>
  );
}

/** Tarjeta hero de Ver Perfil: avatar, nombre, cargo, pills y botón "Editar Perfil".
 * `planLabel`: null = el plan de la empresa activa todavía está cargando, sin pill.
 * `onQrPress`: botón "Mi QR" arriba a la derecha (sin empresa activa no se pasa). */
export function ProfileHeroCard({
  profile,
  planLabel,
  onEditPress,
  onQrPress,
}: {
  profile: ProfileData;
  planLabel: string | null;
  onEditPress?: () => void;
  onQrPress?: () => void;
}) {
  const theme = useTheme();

  return (
    <View style={[styles.hero, { backgroundColor: theme.surface, borderColor: theme.surfaceBorder }]}>
      <ProfileAvatar uri={profile.avatarUrl} size={80} verified />
      <View style={styles.heroText}>
        <ThemedText style={[styles.name, { color: theme.textPrimary }]}>{profile.fullName}</ThemedText>
        {/* Cargo / posición ejecutiva: no existe en el modelo de User — se oculta en vez de
            mostrar "—" (decisión confirmada, misma que editar.tsx). */}
        {!!profile.role && <ThemedText style={[styles.role, { color: theme.textMuted }]}>{profile.role}</ThemedText>}
      </View>
      <View style={styles.pills}>
        {planLabel && <StatusPill label={planLabel} />}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Editar Perfil"
        onPress={onEditPress}
        style={({ pressed }) => [
          styles.editButton,
          { backgroundColor: theme.buttonDark, opacity: pressed ? 0.85 : 1 },
        ]}>
        <SymbolView name={{ ios: 'pencil', android: 'edit', web: 'edit' }} tintColor={theme.onButtonDark} size={14} />
        <ThemedText style={[styles.editLabel, { color: theme.onButtonDark }]}>Editar Perfil</ThemedText>
      </Pressable>
      {/* Último en el árbol: queda encima del resto y el lector lo lee después de "Editar Perfil". */}
      {onQrPress && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Mi QR de contacto"
          onPress={onQrPress}
          style={({ pressed }) => [styles.qrButton, { backgroundColor: theme.surfaceInset, opacity: pressed ? 0.85 : 1 }]}>
          <SymbolView name={{ ios: 'qrcode', android: 'qr_code_2', web: 'qr_code_2' }} tintColor={theme.textPrimary} size={22} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  verifiedBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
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
  hero: {
    borderRadius: 16,
    borderWidth: 1,
    padding: Spacing.four,
    alignItems: 'center',
    gap: Spacing.three,
  },
  qrButton: {
    position: 'absolute',
    top: Spacing.three,
    right: Spacing.three,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroText: {
    alignItems: 'center',
    gap: Spacing.half,
  },
  name: {
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  role: {
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
  },
  pills: {
    // Alto de una StatusPill: al cambiar de empresa la pill falta hasta que llega el plan, y la tarjeta saltaba.
    minHeight: 30,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  editButton: {
    width: 200,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.two + Spacing.half,
    borderRadius: 12,
  },
  editLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
});
