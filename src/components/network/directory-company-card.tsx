import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { CompanyIcon } from '@/components/company/company-icons';
import { AvatarSlot } from '@/components/messages/conversation-avatar';
import { StatusPill } from '@/components/profile/profile-primitives';
import { ThemedText } from '@/components/themed-text';
import { SkeletonBlock, skeletonLine } from '@/components/ui/skeleton';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { CompanyPublicView } from '@/utils/api';

/** Tarjeta del Directorio de Empresas (pestaña Red, Figma 2072:1055 / 2072:730). Mismo look que
 * CompanyCard (Mis Empresas) pero sin rol ni acciones: logo, rubro, "¿Qué hacemos?", 3 tags de
 * lo que ofrece y el botón a la ficha. */
export function DirectoryCompanyCard({ company }: { company: CompanyPublicView }) {
  const theme = useTheme();
  const tags = company.ofrecemos.slice(0, 3);

  return (
    <View style={[styles.card, { backgroundColor: theme.cardElevated, borderColor: theme.surfaceBorder }]}>
      <View style={styles.topRow}>
        <AvatarSlot uri={company.logoUrl} size={48} radius={12} icon="company" />
        <View style={styles.headerText}>
          <ThemedText numberOfLines={2} style={[styles.name, { color: theme.textPrimary }]}>
            {company.name}
          </ThemedText>
          <ThemedText numberOfLines={1} style={[styles.caption, { color: theme.accentText }]}>
            {company.industry}
          </ThemedText>
        </View>
        {company.verified && <StatusPill variant="success" label="Verificado" />}
      </View>

      {company.queHacemos && (
        <View style={[styles.inset, { backgroundColor: theme.surfaceInset }]}>
          <ThemedText style={[styles.insetLabel, { color: theme.textMuted }]}>¿Qué hacemos?</ThemedText>
          <ThemedText type="small" numberOfLines={2} style={{ color: theme.textBody }}>
            {company.queHacemos}
          </ThemedText>
        </View>
      )}

      {tags.length > 0 && (
        <View style={styles.tags}>
          {tags.map((tag) => (
            <StatusPill key={tag} variant="neutral" label={tag} style={styles.tag} />
          ))}
        </View>
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Ver detalles de ${company.name}`}
        onPress={() => router.push(`/empresa/${company.id}`)}
        style={({ pressed }) => [styles.detailsButton, { backgroundColor: theme.buttonDark, opacity: pressed ? 0.85 : 1 }]}>
        <ThemedText style={[styles.detailsLabel, { color: theme.accent }]}>Ver detalles de empresa</ThemedText>
        <CompanyIcon name="arrow-right" color={theme.accent} width={12} height={12} />
      </Pressable>
    </View>
  );
}

/** Esqueleto de DirectoryCompanyCard (usar dentro de un SkeletonGroup). Los bloques van en
 * `surfaceInset`: el default de SkeletonBlock es `cardElevated`, el mismo fondo de la card. */
export function DirectoryCompanyCardSkeleton() {
  const theme = useTheme();
  const block = { backgroundColor: theme.surfaceInset };
  return (
    <View style={[styles.card, { backgroundColor: theme.cardElevated, borderColor: theme.surfaceBorder }]}>
      <View style={styles.topRow}>
        <SkeletonBlock style={[styles.skeletonLogo, block]} />
        <View style={styles.headerText}>
          <SkeletonBlock style={[skeletonLine(20, '60%'), block]} />
          <SkeletonBlock style={[skeletonLine(16, '35%'), block]} />
        </View>
      </View>
      <SkeletonBlock style={[styles.skeletonInset, block]} />
      <SkeletonBlock style={[styles.detailsButton, block]} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    borderWidth: 1,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  headerText: {
    flex: 1,
    gap: Spacing.half,
  },
  // Figma 16/20 600: no hay type exacto, `default` + ajuste.
  name: {
    fontWeight: '600',
    lineHeight: 20,
  },
  // 12/16 500 (mismo patrón que Eyebrow): no hay type de 12.
  caption: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '500',
  },
  inset: {
    borderRadius: 8,
    padding: Spacing.two + Spacing.half,
    gap: Spacing.half,
  },
  insetLabel: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.55,
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one + Spacing.half,
  },
  tag: {
    maxWidth: '100%',
  },
  detailsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    height: 44,
    borderRadius: 8,
  },
  detailsLabel: {
    fontSize: 15,
    fontWeight: '700',
  },
  skeletonLogo: {
    width: 48,
    height: 48,
    borderRadius: 12,
  },
  skeletonInset: {
    height: 62,
    borderRadius: 8,
  },
});
