import { SymbolView } from 'expo-symbols';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { StatusPill } from '@/components/profile/profile-primitives';
import { SocialIcon } from '@/components/post/social-icons';
import { SOCIAL_MEDIA_LABEL, SOCIAL_MEDIA_ROWS, socialHandle, urlHost } from '@/components/post/social-media-data';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { ImpactMetric, PostView, SocialMediaKey } from '@/utils/api';

type Theme = ReturnType<typeof useTheme>;

/** Color de marca de cada red (X y TikTok sin color propio → textPrimary; sitio web → accent). */
export function brandColor(key: SocialMediaKey, theme: Theme): string {
  return {
    linkedin: theme.brandLinkedin,
    youtube: theme.brandYoutube,
    instagram: theme.brandInstagram,
    facebook: theme.brandFacebook,
    x: theme.textPrimary,
    tiktok: theme.textPrimary,
    website: theme.accent,
  }[key];
}

/** Glifo de la red a `size` px. `color` pisa el de marca (p.ej. chip activo). */
export function SocialGlyph({ socialKey, size, color }: { socialKey: SocialMediaKey; size: number; color?: string }) {
  const theme = useTheme();
  const tint = color ?? brandColor(socialKey, theme);
  switch (socialKey) {
    case 'linkedin':
      // Figma no tiene asset de LinkedIn: el diseño claro dibuja "in" en bold con el color de marca.
      return (
        <ThemedText type="smallBold" style={{ color: tint, fontSize: 12, lineHeight: 16 }}>
          in
        </ThemedText>
      );
    case 'tiktok':
      // ponytail: sin asset de TikTok en Figma — nota musical como placeholder hasta tener el logo.
      return <SymbolView tintColor={tint} name={{ ios: 'music.note', android: 'music_note', web: 'music_note' }} size={size} />;
    case 'youtube':
      // ponytail: el asset de YouTube es el tile entero de 32 (play chico adentro); a tamaño de chip se usa el play del sistema.
      return <SymbolView tintColor={tint} name={{ ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' }} size={size} />;
    default:
      return <SocialIcon name={socialKey} color={tint} width={size} height={size} />;
  }
}

/**
 * "Redes Sociales" (Figma 2043:2176/2043:652, ahí "Canales y Redes Oficiales"): LinkedIn, YouTube y Sitio web como
 * filas grandes; Instagram, X, Facebook y TikTok como tiles. Sin redes, no se muestra.
 */
export function PostChannelsCard({ socialMedia, companyName }: { socialMedia: PostView['socialMedia']; companyName: string | null }) {
  const theme = useTheme();
  if (socialMedia.length === 0) return null;
  const empresa = companyName ?? 'la empresa';
  const count = socialMedia.length;
  const rows = socialMedia.filter((s) => SOCIAL_MEDIA_ROWS.includes(s.key));
  const tiles = socialMedia.filter((s) => !SOCIAL_MEDIA_ROWS.includes(s.key));
  const inset = { backgroundColor: theme.surfaceInset, borderColor: theme.surfaceBorder };

  return (
    <View style={[styles.card, { backgroundColor: theme.cardElevated, borderColor: theme.surfaceBorder }]}>
      <View style={styles.header}>
        <View style={styles.headerTitle}>
          <View style={[styles.headerIcon, { backgroundColor: theme.accentSoft }]}>
            <SocialIcon name="link" color={theme.accent} width={14} height={14} />
          </View>
          <ThemedText type="smallBold" accessibilityRole="header" style={[styles.cardTitle, { color: theme.textPrimary }]}>
            Redes Sociales
          </ThemedText>
        </View>
        <StatusPill variant="neutral" label={`${count} ${count === 1 ? 'red' : 'redes'}`} />
      </View>
      <ThemedText type="small" style={{ color: theme.textMuted }}>
        Conéctate directamente con el equipo ejecutivo de {empresa} y accede a coberturas exclusivas:
      </ThemedText>

      {rows.map(({ key, url }) => {
        const label = SOCIAL_MEDIA_LABEL[key];
        return (
          <Pressable
            key={key}
            accessibilityRole="link"
            accessibilityLabel={`Abrir ${label} de ${empresa}`}
            onPress={() => Linking.openURL(url)}
            style={[styles.row, inset]}>
            <View style={styles.rowLeft}>
              {key === 'youtube' ? (
                // El asset de YouTube ya trae su fondo de marca al 10%.
                <SocialIcon name="youtube" color={theme.brandYoutube} width={32} height={32} />
              ) : (
                <View style={styles.rowIcon}>
                  <View style={[StyleSheet.absoluteFill, styles.rowIconBg, { backgroundColor: brandColor(key, theme) }]} />
                  <SocialGlyph socialKey={key} size={16} />
                </View>
              )}
              <View style={styles.rowText}>
                <ThemedText type="smallBold" style={[styles.rowName, { color: theme.textPrimary }]}>
                  {label}
                </ThemedText>
                <ThemedText type="small" numberOfLines={1} style={[styles.caption, { color: theme.textMuted }]}>
                  {/* La API no manda subtítulo: se deriva (sitio web → su dominio). */}
                  {key === 'website' ? urlHost(url) : `${label} • ${empresa}`}
                </ThemedText>
              </View>
            </View>
            <SocialIcon name="external-link" color={theme.textMuted} width={16} height={16} />
          </Pressable>
        );
      })}

      {tiles.length > 0 && (
        <View style={styles.tiles}>
          {tiles.map(({ key, url }) => {
            const label = SOCIAL_MEDIA_LABEL[key];
            return (
              <Pressable
                key={key}
                accessibilityRole="link"
                accessibilityLabel={`Abrir ${label} de ${empresa}`}
                onPress={() => Linking.openURL(url)}
                style={[styles.tile, inset]}>
                <View style={styles.tileGlyph}>
                  <SocialGlyph socialKey={key} size={16} />
                </View>
                <ThemedText type="small" numberOfLines={1} style={[styles.caption, { color: theme.textPrimary }]}>
                  {label}
                </ThemedText>
                <ThemedText type="small" numberOfLines={1} ellipsizeMode="tail" style={[styles.handle, { color: theme.textMuted }]}>
                  {socialHandle(key, url)}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

/** "Highlights Grid" (Figma 2043:2161/2043:634): 2 columnas, dentro de la card de descripción. */
export function ImpactMetricsGrid({ metrics }: { metrics: ImpactMetric[] }) {
  const theme = useTheme();
  if (metrics.length === 0) return null;
  const pairs = Array.from({ length: Math.ceil(metrics.length / 2) }, (_, i) => metrics.slice(i * 2, i * 2 + 2));

  return (
    <View style={styles.metrics}>
      {pairs.map((pair, i) => (
        <View key={i} style={styles.metricsRow}>
          {pair.map((metric, j) => (
            <View
              key={j}
              accessible
              accessibilityLabel={`${metric.label}: ${metric.value}.${metric.caption ? ` ${metric.caption}` : ''}`}
              style={[styles.metric, { backgroundColor: theme.surfaceInset }]}>
              <ThemedText type="small" numberOfLines={2} style={[styles.caption, styles.regular, { color: theme.textMuted }]}>
                {metric.label}
              </ThemedText>
              {/* ponytail: tamaño por largo como en Figma oscuro ("-42%" grande, "LEED Platinum" chico); umbral de 6 caracteres a ojo. */}
              {/* Corto en una línea que se achica: "+1200%" a 36px no entra en media columna a 360dp. */}
              <ThemedText
                type="smallBold"
                numberOfLines={metric.value.length <= 6 ? 1 : 2}
                adjustsFontSizeToFit={metric.value.length <= 6}
                style={[metric.value.length <= 6 ? styles.valueShort : styles.valueLong, { color: theme.successText }]}>
                {metric.value}
              </ThemedText>
              {metric.caption && (
                <ThemedText type="small" style={[styles.caption, styles.regular, { color: theme.textBody }]}>
                  {metric.caption}
                </ThemedText>
              )}
            </View>
          ))}
          {/* Impar: la última card queda a media columna en vez de estirarse. */}
          {pair.length === 1 && <View style={styles.flex} />}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  card: {
    borderRadius: 12,
    borderWidth: 1,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  headerTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    flexShrink: 1,
  },
  headerIcon: {
    width: 24,
    height: 24,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '600',
    flexShrink: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    minHeight: 44,
    padding: Spacing.two,
    borderRadius: 8,
    borderWidth: 1,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + Spacing.one,
    flex: 1,
  },
  rowIcon: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowIconBg: {
    borderRadius: 8,
    opacity: 0.1,
  },
  rowText: {
    flex: 1,
  },
  rowName: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  caption: {
    fontSize: 12,
    lineHeight: 16,
  },
  regular: {
    fontWeight: '400',
  },
  handle: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '600',
  },
  tiles: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
    paddingTop: Spacing.one,
  },
  tile: {
    flexGrow: 1,
    flexBasis: '30%',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    padding: Spacing.two,
    borderRadius: 8,
    borderWidth: 1,
  },
  tileGlyph: {
    height: 16,
    justifyContent: 'center',
    marginBottom: Spacing.one,
  },
  metrics: {
    gap: Spacing.two,
    paddingTop: Spacing.two,
  },
  metricsRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  metric: {
    flex: 1,
    padding: Spacing.two + Spacing.one,
    borderRadius: 8,
  },
  valueShort: {
    fontSize: 36,
    lineHeight: 44,
    fontWeight: '700',
    marginTop: Spacing.one,
  },
  valueLong: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '600',
    marginTop: Spacing.one,
  },
});
