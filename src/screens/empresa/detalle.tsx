import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuthToken } from '@/hooks/use-auth-token';

import { PLAN_LABEL } from '@/components/company/company-card';
import { CompanyIcon } from '@/components/company/company-icons';
import { DOCUMENT_TYPE_LABEL } from '@/components/company/kyb-documents-field';
import { ContactButton } from '@/components/messages/contact-button';
import { PostCard } from '@/components/post/post-card';
import { SocialGlyph } from '@/components/post/post-extras';
import { SocialIcon } from '@/components/post/social-icons';
import { SOCIAL_MEDIA_LABEL } from '@/components/post/social-media-data';
import { useRubrosCatalog } from '@/components/post/use-rubros-catalog';
import { StatusPill } from '@/components/profile/profile-primitives';
import { RegisterHeader } from '@/components/register/register-header';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { EnterpriseLogo, PersonAvatar } from '@/components/ui/avatar';
import { PAGOS_HABILITADOS } from '@/constants/features';
import { Spacing } from '@/constants/theme';
import { useActiveCompany } from '@/hooks/use-active-company';
import { useTheme } from '@/hooks/use-theme';
import {
  cargoTexto,
  COMPANY_NOT_AVAILABLE,
  fetchCompany,
  fetchCompanyPeople,
  fetchPlans,
  fetchPostsFeed,
  SOCIAL_MEDIA_KEYS,
  type CompanyDetail,
  type CompanyDetailMiembro,
  type CompanyDetailPublica,
  type CompanyPerson,
  type CompanyPublicView,
  type CompanyDocumentType,
  type PlanCatalogEntry,
  type PostView,
} from '@/utils/api';
import type { CompanyMemberView } from '@/utils/company-api';
import { withStableCacheKey } from '@/utils/image';

const TIPO_LABEL: Record<CompanyPublicView['tipo'], string> = {
  CLUB: 'Club',
  CLIENTE: 'Cliente',
  PARTNER: 'Partner',
};

const FORMA_JURIDICA_LABEL: Record<NonNullable<CompanyDetailMiembro['formaJuridica']>, string> = {
  JURIDICA: 'Jurídica',
  NATURAL: 'Natural',
};

/** No miembro con plan: trae la vista pública (el perfil básico solo recibe id y nombre). */
const isPublicView = (company: CompanyDetail): company is CompanyDetailPublica => !company.esMiembro && 'industry' in company;

function Badge({ label, bg, fg }: { label: string; bg: string; fg: string }) {
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <ThemedText style={[styles.badgeLabel, { color: fg }]}>{label}</ThemedText>
    </View>
  );
}

function DataRow({ label, value }: { label: string; value: string }) {
  const theme = useTheme();
  return (
    <View style={styles.dataRow}>
      <ThemedText style={[styles.dataLabel, { color: theme.textMuted }]}>{label}</ThemedText>
      <ThemedText style={[styles.dataValue, { color: theme.textPrimary }]}>{value}</ThemedText>
    </View>
  );
}

/** Redes cargadas de la empresa: chips que abren la URL afuera. GET /companies/:id solo las manda a miembros. */
function SocialMediaCard({ company }: { company: CompanyMemberView }) {
  const theme = useTheme();
  const redes = SOCIAL_MEDIA_KEYS.flatMap((key) => (company.socialMedia[key] ? [{ key, url: company.socialMedia[key] }] : []));
  return (
    <View style={[styles.card, { backgroundColor: theme.cardElevated, borderColor: theme.surfaceBorder }]}>
      <View style={styles.cardHeader}>
        <ThemedText accessibilityRole="header" style={[styles.sectionTitle, { color: theme.textPrimary }]}>
          Redes Sociales
        </ThemedText>
        <StatusPill label="Solo miembros" icon="lock" />
      </View>
      {redes.length === 0 ? (
        <ThemedText type="small" style={{ color: theme.textMuted }}>
          La empresa aún no ha agregado sus redes sociales.
        </ThemedText>
      ) : (
        <View style={styles.badgeRow}>
          {redes.map(({ key, url }) => (
            <Pressable
              key={key}
              accessibilityRole="link"
              accessibilityLabel={`Abrir ${SOCIAL_MEDIA_LABEL[key]} de ${company.name}`}
              onPress={() => Linking.openURL(url)}
              style={({ pressed }) => [
                styles.socialChip,
                { backgroundColor: theme.accentSoft, borderColor: theme.border, opacity: pressed ? 0.85 : 1 },
              ]}>
              <SocialGlyph socialKey={key} size={16} />
              <ThemedText type="smallBold" style={{ color: theme.accentText }}>
                {SOCIAL_MEDIA_LABEL[key]}
              </ThemedText>
              <SocialIcon name="external-link" color={theme.accentText} width={12} height={12} />
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

/** Card de sección de la ficha externa: título (+ algo a la derecha) y contenido. */
function PublicSection({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: theme.cardElevated, borderColor: theme.surfaceBorder }]}>
      <View style={styles.cardHeader}>
        <ThemedText accessibilityRole="header" style={[styles.sectionTitle, styles.flexShrink, { color: theme.textPrimary }]}>
          {title}
        </ThemedText>
        {aside}
      </View>
      {children}
    </View>
  );
}

type SectionProps = { company: CompanyDetailPublica; viewerCompanyId: string };

// ponytail: publicaciones y equipo son secundarias — si fallan no se muestran y la ficha sigue
// útil. Sumar un "Toca para reintentar" por sección si aparece el caso real.

/** GET /posts/feed?deEmpresa= (las 3 últimas). Sin publicaciones no se renderiza. */
function RecentPosts({ company, viewerCompanyId }: SectionProps) {
  const getToken = useAuthToken();
  const { rubros } = useRubrosCatalog();
  const [posts, setPosts] = useState<PostView[]>([]);

  useEffect(() => {
    let cancelled = false;
    getToken()
      .then((token) => (token ? fetchPostsFeed({ companyId: viewerCompanyId, deEmpresa: company.id, limit: 3 }, token) : null))
      .then((feed) => !cancelled && feed?.vista === 'COMPLETA' && setPosts(feed.items))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [getToken, viewerCompanyId, company.id]);

  if (posts.length === 0) return null;
  return (
    <PublicSection title="Publicaciones recientes">
      {posts.map((post) => (
        <PostCard key={post.id} post={post} rubros={rubros} />
      ))}
    </PublicSection>
  );
}

/** GET /companies/:id/people con "Contactar" compacto por persona. Sin personas no se renderiza. */
function TeamSection({ company, viewerCompanyId }: SectionProps) {
  const theme = useTheme();
  const getToken = useAuthToken();
  const [people, setPeople] = useState<CompanyPerson[]>([]);

  useEffect(() => {
    let cancelled = false;
    getToken()
      .then((token) => (token ? fetchCompanyPeople(company.id, viewerCompanyId, token) : null))
      .then((next) => !cancelled && next && setPeople(next))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [getToken, viewerCompanyId, company.id]);

  if (people.length === 0) return null;
  return (
    <PublicSection
      title="Equipo & Contactos Clave"
      aside={<StatusPill variant="accent" label={`${people.length} ${people.length === 1 ? 'contacto' : 'contactos'}`} />}>
      <View style={styles.rows}>
        {people.map((persona) => (
          <View key={persona.userId} style={[styles.personRow, { backgroundColor: theme.surfaceInset }]}>
            <PersonAvatar uri={null} size={48} />
            <View style={styles.personText}>
              <ThemedText type="smallBold" numberOfLines={2} style={{ color: theme.textPrimary }}>
                {persona.nombre ?? 'Miembro del equipo'}
              </ThemedText>
              {persona.cargo && (
                <ThemedText numberOfLines={2} style={[styles.caption, { color: theme.accentText }]}>
                  {cargoTexto(persona.cargo)}
                </ThemedText>
              )}
            </View>
            <ContactButton compact destinatario={{ userId: persona.userId, companyId: company.id }} empresa={company} persona={persona} />
          </View>
        ))}
      </View>
    </PublicSection>
  );
}

/**
 * Ficha de una empresa ajena (Figma 2047:2883 / 2047:2299, solo la estructura: sin desbloqueos,
 * sellos de IA ni banner). Nunca muestra teléfono ni correo: la vista pública no los trae.
 */
function PublicCompanyDetail({ company, viewerCompanyId }: SectionProps) {
  const theme = useTheme();
  const cardStyle = [styles.card, { backgroundColor: theme.cardElevated, borderColor: theme.surfaceBorder }];
  const insetStyle = { backgroundColor: theme.surfaceInset };

  return (
    <ScrollView contentContainerStyle={[styles.content, styles.publicContent]}>
      <View style={cardStyle}>
        <View style={styles.identityTop}>
          <EnterpriseLogo uri={company.logoUrl} size={64} />
          {company.verified && <StatusPill variant="success" label="Verificada" />}
        </View>
        <View style={styles.identityText}>
          <ThemedText type="h2" accessibilityRole="header" style={{ color: theme.textPrimary }}>
            {company.name}
          </ThemedText>
          <ThemedText style={[styles.caption, { color: theme.accentText }]}>{company.industry.nombre}</ThemedText>
          <ThemedText style={[styles.caption, { color: theme.textMuted }]}>{TIPO_LABEL[company.tipo]}</ThemedText>
        </View>
      </View>

      {company.queHacemos && (
        <PublicSection title="¿Qué hacemos?">
          <ThemedText style={{ color: theme.textBody }}>{company.queHacemos}</ThemedText>
        </PublicSection>
      )}

      {company.ofrecemos.length > 0 && (
        <PublicSection
          title="¿Qué ofrecemos?"
          aside={
            <ThemedText style={[styles.caption, { color: theme.textMuted }]}>
              {company.ofrecemos.length} {company.ofrecemos.length === 1 ? 'solución' : 'soluciones'}
            </ThemedText>
          }>
          <View style={styles.rows}>
            {company.ofrecemos.map((item) => (
              <View key={item.id} style={[styles.offerRow, insetStyle]}>
                <View style={[styles.offerIcon, { backgroundColor: theme.accentStrong }]}>
                  <CompanyIcon name="tag" color={theme.onButtonDark} width={16} height={16} />
                </View>
                <ThemedText type="smallBold" style={[styles.flexShrink, { color: theme.textPrimary }]}>
                  {item.nombre}
                </ThemedText>
              </View>
            ))}
          </View>
        </PublicSection>
      )}

      {company.buscamos.length > 0 && (
        <PublicSection title="¿Qué buscamos?">
          <ThemedText style={[styles.caption, { color: theme.textMuted }]}>
            Conexiones estratégicas prioritarias para {company.name}:
          </ThemedText>
          <View style={styles.rows}>
            {company.buscamos.map((item) => (
              <View key={item.id} style={[styles.seekRow, insetStyle]}>
                <View style={[styles.bullet, { backgroundColor: theme.accentStrong }]} />
                <ThemedText type="small" style={[styles.flexShrink, { color: theme.textBody }]}>
                  {item.nombre}
                </ThemedText>
              </View>
            ))}
          </View>
        </PublicSection>
      )}

      {/* GalleryGrid (company-edit-sections) es la grilla de edición con tacho y subida: acá solo lectura. */}
      {company.galeria.length > 0 && (
        <PublicSection title="Galería de Operaciones & Servicios">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.gallery}>
            {company.galeria.map((foto, index) => (
              <Image
                key={foto.id}
                source={withStableCacheKey({ uri: foto.url })}
                accessibilityLabel={`Foto ${index + 1} de ${company.galeria.length} de la galería`}
                style={[styles.galleryPhoto, insetStyle]}
                contentFit="cover"
              />
            ))}
          </ScrollView>
        </PublicSection>
      )}

      <RecentPosts company={company} viewerCompanyId={viewerCompanyId} />
      <TeamSection company={company} viewerCompanyId={viewerCompanyId} />
    </ScrollView>
  );
}

export default function EmpresaDetalleScreen() {
  const theme = useTheme();
  const getToken = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  // La API define el alcance con la empresa activa de quien mira: se espera a que cargue.
  const { active } = useActiveCompany();
  const viewerCompanyId = active?.company.id;
  const [loaded, setLoaded] = useState<CompanyDetail | null>(null);
  const [plans, setPlans] = useState<PlanCatalogEntry[] | null>(null);
  // Atado al id: un deep link a otra empresa no muestra el error ni los datos de la anterior.
  const [failure, setFailure] = useState<{ id: string; message: string } | null>(null);

  const load = useCallback(() => {
    if (active === undefined) return;
    getToken()
      .then(async (token) => {
        if (!token) throw new Error('No se pudo obtener la sesión.');
        const [company, plans] = await Promise.all([fetchCompany(id, token, viewerCompanyId), fetchPlans(token)]);
        setLoaded(company);
        setPlans(plans);
        setFailure(null);
      })
      .catch((e: Error) => setFailure({ id, message: e.message }));
  }, [getToken, id, active, viewerCompanyId]);

  // Al volver de Editar Empresa (o Cambiar plan) se ve lo recién guardado.
  useFocusEffect(load);

  // Con error se muestra solo el error (p. ej. un refetch que da 404 porque la empresa quedó bloqueada).
  const error = failure?.id === id ? failure.message : null;
  const company = !error && loaded?.id === id ? loaded : null;
  const notFound = error === COMPANY_NOT_AVAILABLE;

  const breadcrumb = !company ? 'Empresas' : company.esMiembro ? `Empresas / ${company.name}` : `Directorio / ${company.name}`;

  return (
    <ThemedView type="screenBackground" style={styles.flex}>
      <SafeAreaView style={styles.flex}>
        <RegisterHeader title={breadcrumb} onBack={() => router.back()} />

        {/* 404 (fuera de alcance, bloqueada o inexistente): reintentar no cambia nada, solo el mensaje. */}
        {error &&
          (notFound ? (
            <ThemedText accessibilityRole="alert" style={{ color: theme.textMuted, textAlign: 'center' }}>
              {error}
            </ThemedText>
          ) : (
            <Pressable onPress={load} accessibilityRole="button" accessibilityLabel={`${error} Reintentar`}>
              <ThemedText style={{ color: theme.textMuted, textAlign: 'center' }}>{error} Toca para reintentar.</ThemedText>
            </Pressable>
          ))}

        {!company && !error && <ActivityIndicator color={theme.accent} style={styles.loading} />}

        {company && isPublicView(company) && viewerCompanyId && (
          <PublicCompanyDetail company={company} viewerCompanyId={viewerCompanyId} />
        )}

        {/* Perfil básico (sin empresa activa o con el pago pendiente): la API solo manda el nombre. */}
        {company && !company.esMiembro && !(viewerCompanyId && isPublicView(company)) && (
          <ScrollView contentContainerStyle={[styles.content, styles.publicContent]}>
            <View style={[styles.card, { backgroundColor: theme.cardElevated, borderColor: theme.surfaceBorder }]}>
              <EnterpriseLogo uri={null} size={64} />
              <ThemedText type="h2" accessibilityRole="header" style={{ color: theme.textPrimary }}>
                {company.name}
              </ThemedText>
              <ThemedText type="small" style={{ color: theme.textMuted }}>
                Con perfil básico solo ves el nombre de la empresa.
              </ThemedText>
            </View>
          </ScrollView>
        )}

        {company?.esMiembro && (
          <ScrollView contentContainerStyle={styles.content}>
            <View style={[styles.card, { backgroundColor: theme.cardElevated, borderColor: theme.surfaceBorder }]}>
              <View style={styles.memberHeader}>
                <EnterpriseLogo uri={company.logoUrl} size={64} />
                <ThemedText style={[styles.name, styles.flexShrink, { color: theme.textPrimary }]}>{company.name}</ThemedText>
              </View>
              {/* Miembro: siempre hay al menos el badge de plan (la ficha ajena va en PublicCompanyDetail). */}
              {company.esMiembro && (
                <View style={styles.badgeRow}>
                  {company.verified && <Badge label="Verificado" bg={theme.seekIconSoft} fg={theme.success} />}
                  {company.esMiembro && <Badge label={`Plan ${PLAN_LABEL[company.plan]}`} bg={theme.buttonDark} fg={theme.accent} />}
                  {company.esMiembro && company.formaJuridica && (
                    <Badge label={FORMA_JURIDICA_LABEL[company.formaJuridica]} bg={theme.buttonDark} fg={theme.accent} />
                  )}
                </View>
              )}
            </View>

            {company.esMiembro && <SocialMediaCard company={company as CompanyMemberView} />}

            {/* No miembro: sin plan, RFC, precio, cupos, aviso de pago ni documentos (GET /companies/:id público). */}
            {company.esMiembro && (
              <View style={[styles.card, { backgroundColor: theme.cardElevated, borderColor: theme.surfaceBorder }]}>
                <ThemedText style={[styles.sectionTitle, { color: theme.textPrimary }]}>Datos Corporativos & Fiscales</ThemedText>
                <DataRow label="RFC" value={company.rfc} />
                <DataRow label="Industria" value={company.industry.nombre} />
                <DataRow label="Tipo" value={TIPO_LABEL[company.tipo]} />
                <DataRow label="Plan" value={PLAN_LABEL[company.plan]} />
                {company.estado === 'PENDIENTE_PAGO' ? (
                  <ThemedText style={{ color: theme.warningText }}>
                    El pago todavía no se confirma: hasta que se acredite, la empresa opera con los derechos de perfil
                    básico aunque el plan elegido sea {PLAN_LABEL[company.plan]}.
                  </ThemedText>
                ) : (
                  (() => {
                    // `plans` no trae RED_PRIVADA (no es contratable) — ahí no hay catálogo que mostrar.
                    const catalog = plans?.find((p) => p.code === company.plan);
                    if (!catalog) return null;
                    return (
                      <>
                        <DataRow label="Precio mensual" value={`$${catalog.precioUsdMes} USD`} />
                        <DataRow label="Publicaciones por tipo al mes" value={String(catalog.cupos.publicacionesPorTipoMes)} />
                        <DataRow label="Conversaciones iniciadas al mes" value={String(catalog.cupos.iniciarConversacionesMes)} />
                        <DataRow label="Sugerencias al mes" value={String(catalog.cupos.sugerenciasMes)} />
                        <DataRow label="Contactos de equipo" value={String(catalog.cupos.contactos)} />
                      </>
                    );
                  })()
                )}
                {company.puedeCambiarPlan && PAGOS_HABILITADOS && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Cambiar plan"
                    onPress={() => router.push(`/empresa/plan?companyId=${company.id}`)}
                    style={({ pressed }) => [styles.detailsButton, { backgroundColor: theme.buttonDark, opacity: pressed ? 0.85 : 1 }]}>
                    <ThemedText style={[styles.detailsLabel, { color: theme.accent }]}>Cambiar plan</ThemedText>
                    <CompanyIcon name="arrow-right" color={theme.accent} width={12} height={12} />
                  </Pressable>
                )}
              </View>
            )}

            {company.esMiembro && company.rol === 'ADMINISTRADOR' && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Editar empresa"
                onPress={() => router.push(`/empresa/editar?companyId=${company.id}`)}
                style={({ pressed }) => [styles.detailsButton, { backgroundColor: theme.buttonDark, opacity: pressed ? 0.85 : 1 }]}>
                <ThemedText style={[styles.detailsLabel, { color: theme.accent }]}>Editar empresa</ThemedText>
                <CompanyIcon name="edit" color={theme.accent} width={12} height={12} />
              </Pressable>
            )}

            {company.esMiembro && company.documentos.length > 0 && (
              <View style={[styles.card, { backgroundColor: theme.cardElevated, borderColor: theme.surfaceBorder }]}>
                <ThemedText style={[styles.sectionTitle, { color: theme.textPrimary }]}>Documentos</ThemedText>
                {company.documentos.map((doc, index) => (
                  <View key={`${doc.tipo}-${index}`} style={styles.docRow}>
                    <CompanyIcon name="tag" color={theme.accent} width={13} height={13} />
                    <ThemedText style={[styles.docLabel, { color: theme.textPrimary }]}>{DOCUMENT_TYPE_LABEL[doc.tipo as CompanyDocumentType] ?? doc.tipo}</ThemedText>
                  </View>
                ))}
              </View>
            )}
          </ScrollView>
        )}
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  flexShrink: {
    flexShrink: 1,
  },
  content: {
    gap: Spacing.four,
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.six,
  },
  // Figma 20 de margen lateral en la ficha externa.
  publicContent: {
    paddingHorizontal: Spacing.three + Spacing.one,
  },
  identityTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  identityText: {
    gap: Spacing.half,
  },
  // 12/16 (industria, tipo, contadores, bajadas, cargo): no hay type de 12, mismo patrón que Eyebrow.
  caption: {
    fontSize: 12,
    lineHeight: 16,
  },
  rows: {
    gap: Spacing.two,
  },
  offerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.two,
    borderRadius: 8,
  },
  offerIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seekRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.two + Spacing.half,
    borderRadius: 8,
  },
  bullet: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  gallery: {
    gap: Spacing.two,
  },
  galleryPhoto: {
    width: 264,
    height: 176,
    borderRadius: 8,
  },
  // flexWrap: el aviso de cupo de ContactButton compact ocupa el 100% y cae debajo de la fila.
  personRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.two,
    borderRadius: 8,
  },
  personText: {
    flex: 1,
    gap: Spacing.half,
  },
  loading: {
    marginTop: Spacing.four,
  },
  card: {
    borderRadius: 12,
    borderWidth: 1,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  socialChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 44,
    paddingHorizontal: Spacing.three,
    borderRadius: 9999,
    borderWidth: 1,
  },
  memberHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  name: {
    fontSize: 20,
    fontWeight: '700',
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  badge: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  badgeLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  dataRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  dataLabel: {
    fontSize: 13,
  },
  dataValue: {
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'right',
  },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  docLabel: {
    fontSize: 13,
  },
  detailsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    height: 44,
    borderRadius: 8,
    marginTop: Spacing.two,
  },
  detailsLabel: {
    fontSize: 15,
    fontWeight: '700',
  },
});
