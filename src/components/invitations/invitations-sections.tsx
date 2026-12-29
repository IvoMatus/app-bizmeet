import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ProfileIcon } from '@/components/profile/profile-icons';
import { SectionCard, StatusPill } from '@/components/profile/profile-primitives';
import { ThemedText } from '@/components/themed-text';
import { venceLabel, type LinkedCompany, type PendingInvitation } from '@/components/invitations/invitations-data';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { cargoTexto, type Cargo } from '@/utils/api';

const ROLE_LABEL = { ADMINISTRADOR: 'Administrador', INVITADO: 'Invitado' } as const;

function CargoRow({ cargo }: { cargo: Cargo }) {
  const theme = useTheme();
  return (
    <View style={styles.roleRow}>
      <ProfileIcon name="person" color={theme.accent} width={14} height={14} />
      <ThemedText type="smallBold" themeColor="textPrimary" style={styles.flex1}>
        Cargo asignado: {cargoTexto(cargo)}
      </ThemedText>
    </View>
  );
}

/**
 * Card de una invitación pendiente: empresa, rol propuesto y vencimiento si tiene (`GET /invitations/mine`).
 * El mock original del Figma traía industry/location/verified/invitadoPor/mensaje/privilegios —
 * ninguno existe en el backend hoy, así que se muestran solo los campos reales.
 */
export function PendingInvitationCard({
  invitation,
  onAccept,
  onReject,
}: {
  invitation: PendingInvitation;
  onAccept: (invitation: PendingInvitation) => void;
  onReject: (invitation: PendingInvitation) => void;
}) {
  const theme = useTheme();
  const vence = venceLabel(invitation.venceEn);

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.accent }]}>
      <View style={styles.headerRow}>
        <View style={[styles.avatar, { backgroundColor: theme.accentSoft }]}>
          <ProfileIcon name="network" color={theme.accent} width={16} height={16} />
        </View>
        <View style={styles.flex1}>
          <ThemedText type="smallBold" themeColor="textPrimary" numberOfLines={1}>
            {invitation.companyName}
          </ThemedText>
          {vence && (
            <ThemedText type="small" themeColor="textMuted">
              {vence}
            </ThemedText>
          )}
        </View>
      </View>

      <View style={styles.roleRow}>
        <ProfileIcon name="rosette" color={theme.accent} width={14} height={14} />
        <ThemedText type="smallBold" themeColor="textPrimary">
          Rol propuesto: {ROLE_LABEL[invitation.proposedRole]}
        </ThemedText>
      </View>

      {invitation.cargo && <CargoRow cargo={invitation.cargo} />}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Aceptar invitación de ${invitation.companyName}`}
        onPress={() => onAccept(invitation)}
        style={({ pressed }) => [styles.primaryButton, { backgroundColor: theme.accent, opacity: pressed ? 0.85 : 1 }]}>
        <ThemedText type="smallBold" style={{ color: theme.onButtonDark }}>
          Aceptar Invitación
        </ThemedText>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Rechazar invitación de ${invitation.companyName}`}
        onPress={() => onReject(invitation)}
        style={({ pressed }) => [styles.outlineButton, { borderColor: theme.error, opacity: pressed ? 0.7 : 1 }]}>
        <ThemedText type="smallBold" themeColor="error">
          Rechazar
        </ThemedText>
      </Pressable>
    </View>
  );
}

/** Card de empresa vinculada: titular (admin) o invitado (puede revocar su membresía). */
export function LinkedCompanyCard({ company, onRevoke }: { company: LinkedCompany; onRevoke: (c: LinkedCompany) => void }) {
  const theme = useTheme();
  const isTitular = company.kind === 'titular';

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.surfaceBorder }]}>
      <View style={styles.headerRow}>
        <View style={[styles.avatar, { backgroundColor: isTitular ? theme.successSurface : theme.accentSoft }]}>
          <ProfileIcon name="home" color={isTitular ? theme.success : theme.accent} width={16} height={16} />
        </View>
        <View style={styles.flex1}>
          <ThemedText type="smallBold" themeColor="textPrimary" numberOfLines={1}>
            {company.companyName}
          </ThemedText>
          <ThemedText type="small" themeColor="textMuted">
            {isTitular ? 'Titular • Creador de la Organización' : 'Miembro Asociado'}
          </ThemedText>
        </View>
        <StatusPill label={isTitular ? 'EMPRESA TITULAR' : 'ACTIVA'} variant={isTitular ? 'success' : 'accent'} />
      </View>

      <View style={[styles.quoteBlock, { backgroundColor: theme.surfaceInset }]}>
        <ThemedText type="small" themeColor="textMuted">
          {isTitular ? 'Rol ejecutivo' : 'Rol colaborativo'} • Vigente • Plan {company.planLabel}
        </ThemedText>
        <ThemedText type="small" themeColor="textPrimary">
          {ROLE_LABEL[company.role]}
        </ThemedText>
      </View>

      {!isTitular && company.cargo && <CargoRow cargo={company.cargo} />}

      {isTitular ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Administrar Equipo e Invitaciones"
          onPress={() => router.push(`/perfil/equipo?companyId=${company.id}`)}
          // ponytail: el Figma claro pinta este botón con el valor dark de buttonDark — posible
          // inconsistencia del diseño, se mantiene theme.buttonDark (el token real de este modo)
          // salvo que el diseñador confirme que debe ser fijo. Ver brief.
          style={({ pressed }) => [styles.darkButton, { backgroundColor: theme.buttonDark, opacity: pressed ? 0.85 : 1 }]}>
          <ThemedText type="smallBold" style={{ color: theme.onButtonDark }}>
            Administrar Equipo e Invitaciones
          </ThemedText>
        </Pressable>
      ) : (
        <>
          <View style={[styles.warningBanner, { backgroundColor: theme.warningSurface, borderColor: theme.warningBorder }]}>
            <ThemedText type="small" style={{ color: theme.warningText }}>
              Si te sales, perderás acceso a esta empresa y a sus publicaciones. Deberás ser invitado nuevamente para
              volver a unirte.
            </ThemedText>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Revocar membresía de ${company.companyName}`}
            onPress={() => onRevoke(company)}
            style={({ pressed }) => [styles.outlineButton, { borderColor: theme.error, opacity: pressed ? 0.7 : 1 }]}>
            <ThemedText type="smallBold" themeColor="error">
              Revocar membresía / Salirme de esta empresa
            </ThemedText>
          </Pressable>
        </>
      )}
    </View>
  );
}

/** Banner informativo final: cómo invitar colaboradores desde la empresa titular. */
export function InviteFromCompanyBanner() {
  return (
    <SectionCard>
      <ThemedText type="smallBold" themeColor="textPrimary">
        ¿Deseas sumar colaboradores?
      </ThemedText>
      <ThemedText type="small" themeColor="textMuted">
        Para enviar una invitación desde tu empresa titular ve a{' '}
        <ThemedText type="smallBold" themeColor="accent">
          Empresa &gt; Equipo &gt; Invitar Colaborador
        </ThemedText>
        .
      </ThemedText>
    </SectionCard>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  card: { borderRadius: 16, borderWidth: 1, padding: Spacing.three, gap: Spacing.three },
  headerRow: { flexDirection: 'row', gap: Spacing.two, alignItems: 'flex-start' },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  roleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  quoteBlock: { borderRadius: 12, padding: Spacing.three, gap: Spacing.half },
  italic: { fontStyle: 'italic' },
  eyebrow: { fontSize: 11, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase', marginBottom: Spacing.two },
  privilegeRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.two, marginTop: Spacing.one },
  bullet: { width: 6, height: 6, borderRadius: 3, marginTop: 6 },
  primaryButton: { height: 48, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  outlineButton: { height: 44, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  darkButton: { height: 48, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  warningBanner: { borderRadius: 12, borderWidth: 1, padding: Spacing.three },
});
