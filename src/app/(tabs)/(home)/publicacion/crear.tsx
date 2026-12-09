import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useController, useForm, useFormState, type Control } from 'react-hook-form';

import { useAuthToken } from '@/hooks/use-auth-token';
import { useDiscardGuard } from '@/hooks/use-discard-guard';

import { AttachmentDropzone } from '@/components/post/attachment-dropzone';
import { AttachmentThumbnail } from '@/components/post/attachment-thumbnail';
import { POST_TYPE_CHIPS, type PostTypeChip } from '@/components/post/post-data';
import { ImpactMetricsEditor, SocialMediaSelector, type ImpactMetricsValues } from '@/components/post/post-extras-fields';
import { useCompanyBlocked } from '@/components/post/use-company-blocked';
import { MAX_ATTACHMENTS, MAX_VIDEO_SECONDS, usePostAttachments, type PostAttachment } from '@/components/post/use-post-attachments';
import { useRubrosCatalog } from '@/components/post/use-rubros-catalog';
import { PrimaryButton } from '@/components/register/primary-button';
import { showAlert } from '@/components/ui/app-alert';
import { FormInput } from '@/components/ui/form-input';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useActiveCompany } from '@/hooks/use-active-company';
import { useTheme } from '@/hooks/use-theme';
import { createPost, fetchPostQuota, type AdjuntoView, type PostQuotaView, type Rubro, type SocialMediaKey } from '@/utils/api';

type CreatePostForm = ImpactMetricsValues & {
  title: string;
  description: string;
  industries: string[];
  socialMediaKeys: SocialMediaKey[];
};

/** RN-PUB-03: saldo por tipo, siempre contra el backend — sin valor fijo en el componente. */
function useQuota(companyId: string) {
  const getToken = useAuthToken();
  const [quota, setQuota] = useState<PostQuotaView | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    getToken()
      .then((token) => {
        if (!token) throw new Error('No se pudo obtener la sesión.');
        return fetchPostQuota(companyId, token);
      })
      .then((next) => {
        setQuota(next);
        setError(null);
      })
      .catch((e: Error) => setError(e.message));
  }, [companyId, getToken]);

  useEffect(load, [load]);

  return { quota, error, reload: load };
}

function QuotaBadge({ chip, quota, error, onRetry }: { chip: PostTypeChip; quota: PostQuotaView | null; error: string | null; onRetry: () => void }) {
  const theme = useTheme();

  if (error) {
    return (
      <Pressable onPress={onRetry} accessibilityRole="button" accessibilityLabel="Reintentar cargar saldo" style={[styles.quotaBadge, { borderColor: theme.error }]}>
        <ThemedText type="small" style={{ color: theme.error }}>
          {error} Toca para reintentar.
        </ThemedText>
      </Pressable>
    );
  }
  if (!quota) {
    // Reserva el alto del badge mientras carga (mismo texto, invisible, con el spinner encima):
    // si no, al llegar el saldo el badge empujaba todo el formulario hacia abajo.
    // ponytail: alto calcado del caso "Te quedan X de Y"; con un `motivo` largo puede variar una línea.
    return (
      <View style={[styles.quotaBadge, { backgroundColor: theme.accentSoft, borderColor: theme.accent }]}>
        <ThemedText
          type="small"
          style={{ fontWeight: '700', opacity: 0 }}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants">
          Te quedan 0 de 0 publicaciones de este tipo este mes.
        </ThemedText>
        <ActivityIndicator color={theme.accent} style={StyleSheet.absoluteFill} accessibilityLabel="Cargando saldo de publicaciones" />
      </View>
    );
  }

  const { permitida, saldo, limite, motivo } = quota.cupos[chip.tipo];
  const exhausted = !permitida || saldo <= 0;
  const low = !exhausted && saldo <= 1;
  // ponytail: el theme no tiene fondos "soft" para warning/error — se mantiene accentSoft como
  // base y solo se cambia borde y texto, igual que el resto de badges de estado del repo.
  const stateColor = exhausted ? theme.error : low ? theme.warning : theme.accent;

  return (
    <View style={[styles.quotaBadge, { backgroundColor: theme.accentSoft, borderColor: stateColor }]}>
      <ThemedText type="small" style={{ color: stateColor, fontWeight: '700' }}>
        {exhausted
          ? motivo ?? `Sin cupo disponible este mes para publicaciones de tipo ${chip.label}.`
          : `Te quedan ${saldo} de ${limite} publicaciones de este tipo este mes.`}
      </ThemedText>
    </View>
  );
}

function TypeSelector({ selected, onSelect }: { selected: PostTypeChip; onSelect: (chip: PostTypeChip) => void }) {
  const theme = useTheme();
  return (
    <View style={styles.chipsRow}>
      {POST_TYPE_CHIPS.map((chip) => {
        const active = chip.key === selected.key;
        return (
          <Pressable
            key={chip.key}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            accessibilityLabel={chip.label}
            onPress={() => onSelect(chip)}
            style={[
              styles.chip,
              { backgroundColor: active ? theme.accentSoft : theme.surfaceInset, borderColor: active ? theme.accent : theme.surfaceBorder },
            ]}>
            {active && <SymbolView tintColor={theme.accent} name={{ ios: 'checkmark', android: 'check', web: 'check' }} size={14} />}
            <ThemedText type="small" style={{ color: active ? theme.accent : theme.textMuted }}>
              {chip.label}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

function IndustrySelector({
  control,
  rubros,
  error,
  onRetry,
  saldoDisponible,
}: {
  control: Control<CreatePostForm>;
  rubros: Rubro[] | null;
  error: string | null;
  onRetry: () => void;
  /** Saldo del tipo seleccionado (RN-PUB-01: cada rubro consume 1 cupo propio). `null` = desconocido. */
  saldoDisponible: number | null;
}) {
  const theme = useTheme();
  const { field } = useController({ control, name: 'industries' });
  const selected: string[] = field.value ?? [];

  // UX preventiva simple: no deja agregar más rubros de los que alcanza el saldo total. La
  // validación dura (duplicados, códigos inválidos) la hace el servidor con 400/409 real.
  const atSaldoLimit = saldoDisponible !== null && selected.length >= saldoDisponible;

  function toggle(codigo: string) {
    if (selected.includes(codigo)) {
      field.onChange(selected.filter((c) => c !== codigo));
      return;
    }
    if (atSaldoLimit) {
      showAlert('Sin saldo para más rubros', 'Cada rubro adicional consume 1 cupo de este tipo este mes — no te queda saldo para agregar otro.');
      return;
    }
    field.onChange([...selected, codigo]);
  }

  return (
    <View style={styles.field}>
      <ThemedText type="smallBold">Rubro o Sector Industrial*</ThemedText>
      <ThemedText type="small" style={{ color: theme.textMuted }}>
        Cada rubro adicional consume 1 cupo de publicaciones de este tipo este mes.
      </ThemedText>

      {error && (
        <Pressable onPress={onRetry} accessibilityRole="button" accessibilityLabel="Reintentar cargar rubros">
          <ThemedText type="small" style={{ color: theme.error }}>
            {error} Toca para reintentar.
          </ThemedText>
        </Pressable>
      )}
      {!rubros && !error && <ActivityIndicator color={theme.accent} />}

      <View style={styles.chipsRow}>
        {rubros?.map((rubro) => {
          const active = selected.includes(rubro.codigo);
          return (
            <Pressable
              key={rubro.codigo}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: active }}
              accessibilityLabel={rubro.nombre}
              onPress={() => toggle(rubro.codigo)}
              style={[
                styles.chip,
                { backgroundColor: active ? theme.accent : theme.surfaceInset, borderColor: active ? theme.accent : theme.surfaceBorder },
              ]}>
              <ThemedText type="small" style={{ color: active ? theme.screenBackground : theme.textMuted }}>
                {rubro.nombre}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

type MediaTab = 'FOTOS' | 'VIDEO';

/** Sección "Activos Multimedia" (Figma 2043:1204): tabs Fotos/Video, dropzone + miniaturas.
 * La API admite hasta MAX_ATTACHMENTS adjuntos por publicación, de los cuales 1 video. */
function MediaSection({
  attachments,
  add,
  addVideo,
  remove,
  retry,
}: {
  attachments: PostAttachment[];
  add: () => void;
  addVideo: (source: 'library' | 'camera') => void;
  remove: (uri: string) => void;
  retry: (uri: string) => void;
}) {
  const theme = useTheme();
  const [mediaTab, setMediaTab] = useState<MediaTab>('FOTOS');
  const photos = attachments.filter((a) => a.tipo === 'IMAGEN');
  const video = attachments.find((a) => a.tipo === 'VIDEO');
  const full = attachments.length >= MAX_ATTACHMENTS;
  const doneCount = attachments.filter((a) => a.status === 'done').length;
  const thumbnail = (attachment: PostAttachment, isMain: boolean) => (
    <AttachmentThumbnail
      key={attachment.uri}
      attachment={attachment}
      isMain={isMain}
      onRemove={() => remove(attachment.uri)}
      onRetry={() => retry(attachment.uri)}
    />
  );

  return (
    <View style={styles.field}>
      <View style={styles.mediaHeader}>
        <View style={styles.mediaHeaderLeft}>
          <SymbolView tintColor={theme.textPrimary} name={{ ios: 'photo.on.rectangle', android: 'photo_library', web: 'photo_library' }} size={18} />
          <ThemedText type="smallBold">Activos Multimedia</ThemedText>
        </View>
        <View style={[styles.loadedBadge, { backgroundColor: theme.successSurface }]}>
          <ThemedText type="small" style={{ color: theme.eyebrow, fontWeight: '700' }}>
            {doneCount}/{MAX_ATTACHMENTS} Cargado
          </ThemedText>
        </View>
      </View>

      <SegmentedControl
        accessibilityLabel="Tipo de adjunto multimedia"
        value={mediaTab}
        onChange={setMediaTab}
        options={[
          { value: 'FOTOS', label: `Fotos (máx. ${MAX_ATTACHMENTS})` },
          { value: 'VIDEO', label: 'Video (máx. 1)' },
        ]}
      />

      {mediaTab === 'FOTOS' ? (
        <>
          {!full && <AttachmentDropzone onPress={add} />}
          {photos.length > 0 && <View style={styles.photoGrid}>{photos.map((photo, index) => thumbnail(photo, index === 0))}</View>}
        </>
      ) : video ? (
        <View style={styles.photoGrid}>{thumbnail(video, false)}</View>
      ) : full ? (
        <ThemedText type="small" style={{ color: theme.textMuted }}>
          Ya tienes {MAX_ATTACHMENTS} adjuntos: quita una foto para agregar un video.
        </ThemedText>
      ) : (
        <View style={styles.videoOptions}>
          <AttachmentDropzone
            style={styles.videoOption}
            onPress={() => addVideo('library')}
            title="Elegir de la galería"
            caption={`MP4 o MOV · hasta ${MAX_VIDEO_SECONDS} s y 50 MB`}
            accessibilityLabel="Elegir video de la galería"
            accessibilityHint="Abre la galería para elegir un video"
            icon={{ ios: 'film', android: 'video_library', web: 'video_library' }}
          />
          <AttachmentDropzone
            style={styles.videoOption}
            onPress={() => addVideo('camera')}
            title="Grabar video"
            caption={`Hasta ${MAX_VIDEO_SECONDS} s`}
            accessibilityLabel="Grabar video"
            accessibilityHint="Abre la cámara para grabar un video"
            icon={{ ios: 'video.fill', android: 'videocam', web: 'videocam' }}
          />
        </View>
      )}
    </View>
  );
}

/** Crear Publicación (T3.1) — tipo, saldo del mes (RN-PUB-03), multimedia y especificaciones. */
export default function CrearPublicacionScreen() {
  const theme = useTheme();
  const getToken = useAuthToken();
  const { companyId } = useLocalSearchParams<{ companyId: string }>();
  const { control, handleSubmit } = useForm<CreatePostForm>({
    defaultValues: { title: '', description: '', industries: [], socialMediaKeys: [], impactMetrics: [] },
  });
  const { field: socialField } = useController({ control, name: 'socialMediaKeys' });
  // ponytail: redes de GET /companies/mine (cargadas al iniciar); si cambiaron en otro dispositivo
  // la API responde 400 con su mensaje, que se muestra tal cual.
  const { companies } = useActiveCompany();
  const companySocialMedia = companies?.find((m) => m.company.id === companyId)?.company.socialMedia;
  const [selectedType, setSelectedType] = useState<PostTypeChip>(POST_TYPE_CHIPS[0]);
  const { attachments, add: addPhoto, addVideo, remove: removeAttachment, retry: retryAttachment, uploading } =
    usePostAttachments(companyId);
  const [submitting, setSubmitting] = useState(false);
  const { isDirty: formIsDirty } = useFormState({ control });
  const allowExit = useDiscardGuard(formIsDirty || attachments.length > 0, {
    title: '¿Descartar publicación?',
    message: 'Perderás los cambios no guardados.',
  });

  const { quota, error: quotaError, reload: reloadQuota } = useQuota(companyId);
  const { rubros, error: rubrosError, reload: reloadRubros } = useRubrosCatalog();
  const { blocked, error: blockedError } = useCompanyBlocked(companyId);

  const typeQuota = quota?.cupos[selectedType.tipo];
  const outOfQuota = typeQuota ? !typeQuota.permitida || typeQuota.saldo <= 0 : false;
  const canPublish = !outOfQuota && !!quota && !quotaError && !blocked && !uploading;

  function onSubmit(data: CreatePostForm) {
    if (!canPublish || submitting) return;
    setSubmitting(true);
    // Fotos primero: el muro muestra el primer adjunto como portada y el video no trae miniatura.
    const adjuntos: AdjuntoView[] = attachments
      .filter((a): a is typeof a & { key: string } => a.status === 'done' && a.key !== null)
      .sort((a, b) => Number(a.tipo === 'VIDEO') - Number(b.tipo === 'VIDEO'))
      .map((a) => ({ tipo: a.tipo, key: a.key }));
    getToken()
      .then((token) => {
        if (!token) throw new Error('No se pudo obtener la sesión.');
        return createPost(
          {
            companyId,
            tipo: selectedType.tipo,
            subtipo: selectedType.subtipo,
            rubros: data.industries,
            titulo: data.title,
            descripcion: data.description,
            adjuntos,
            ...(data.socialMediaKeys.length > 0 && { socialMediaKeys: data.socialMediaKeys }),
            ...(data.impactMetrics.length > 0 && {
              impactMetrics: data.impactMetrics.map(({ label, value, caption }) => ({
                label: label.trim(),
                value: value.trim(),
                ...(caption.trim() && { caption: caption.trim() }),
              })),
            }),
          },
          token
        );
      })
      .then((post) => {
        showAlert('Publicación creada', `"${data.title}" se publicó como ${selectedType.label}.`, [
          {
            text: 'OK',
            onPress: () => {
              allowExit();
              // Vuelve al Muro con `publicada`: el Muro recarga el feed (con el rubro activo) al
              // cambiar ese param — un back() pelado lo dejaba con la lista vieja.
              router.dismissTo({ pathname: '/', params: { publicada: post.id } });
            },
          },
        ]);
      })
      .catch((e: Error) => showAlert('No se pudo publicar', e.message))
      .finally(() => setSubmitting(false));
  }

  return (
    <ThemedView type="screenBackground" style={styles.flex}>
      {/* edges top-only: la barra inferior de (tabs) (app-tabs.tsx) ya pone su propio inset
          inferior — pedirle el suyo también acá duplicaría el espacio debajo de "Publicar". */}
      <SafeAreaView style={styles.flex} edges={['top']}>
        <View style={styles.header}>
          <View>
            <ThemedText type="small" style={{ color: theme.accent, fontWeight: '700' }}>
              Paso 1 de 2
            </ThemedText>
            <ThemedText type="smallBold" style={{ color: theme.textPrimary, fontSize: 18 }}>
              Crear Publicación
            </ThemedText>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cancelar"
            onPress={() => router.back()}
            style={styles.headerButton}>
            <SymbolView tintColor={theme.textMuted} name={{ ios: 'xmark', android: 'close', web: 'close' }} size={18} />
          </Pressable>
        </View>

        {blocked && (
          <ThemedText type="small" style={{ color: theme.error, textAlign: 'center', paddingHorizontal: Spacing.three }}>
            Tu empresa está bloqueada y no puede publicar.
          </ThemedText>
        )}
        {blockedError && (
          <ThemedText type="small" style={{ color: theme.textMuted, textAlign: 'center', paddingHorizontal: Spacing.three }}>
            No pudimos confirmar el estado de tu empresa ({blockedError}).
          </ThemedText>
        )}

        <ScrollView contentContainerStyle={styles.content}>
          <ThemedText type="smallBold">Tipo de Publicación*</ThemedText>
          <TypeSelector selected={selectedType} onSelect={setSelectedType} />
          <QuotaBadge chip={selectedType} quota={quota} error={quotaError} onRetry={reloadQuota} />

          <MediaSection attachments={attachments} add={addPhoto} addVideo={addVideo} remove={removeAttachment} retry={retryAttachment} />

          <ThemedText type="smallBold">Especificaciones</ThemedText>
          <FormInput control={control} name="title" label="Título*" placeholder="Ej. Ofrezco servicio de auditoría" rules={{ required: 'Requerido' }} />
          <IndustrySelector
            control={control}
            rubros={rubros}
            error={rubrosError}
            onRetry={reloadRubros}
            saldoDisponible={typeQuota?.saldo ?? null}
          />
          <FormInput
            control={control}
            name="description"
            label="Descripción*"
            placeholder="Describe tu publicación"
            multiline
            rows={4}
            rules={{ required: 'Requerido' }}
          />
          {/* Control es invariante en su tipo: el sub-form tipado aparte necesita el cast. */}
          <ImpactMetricsEditor control={control as unknown as Control<ImpactMetricsValues>} />
          <SocialMediaSelector socialMedia={companySocialMedia} value={socialField.value} onChange={socialField.onChange} />
        </ScrollView>

        <View style={styles.footer}>
          <PrimaryButton
            label={
              submitting
                ? 'Publicando…'
                : blocked
                  ? 'Empresa bloqueada'
                  : outOfQuota
                    ? 'Sin cupo disponible'
                    : uploading
                      ? 'Subiendo archivos…'
                      : 'Publicar'
            }
            onPress={handleSubmit(onSubmit)}
            disabled={!canPublish || submitting}
          />
          {outOfQuota && !blocked && (
            <ThemedText type="small" style={{ color: theme.error, textAlign: 'center' }}>
              Agotaste el cupo mensual de publicaciones tipo {selectedType.label}.
            </ThemedText>
          )}
        </View>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  headerButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.six,
  },
  field: {
    gap: Spacing.one,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
    marginBottom: Spacing.two,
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
  quotaBadge: {
    borderRadius: Spacing.two,
    borderWidth: 1,
    padding: Spacing.two,
    marginBottom: Spacing.three,
  },
  mediaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Spacing.two,
  },
  mediaHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  loadedBadge: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: 999,
  },
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  videoOptions: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  videoOption: {
    flex: 1,
  },
  footer: {
    padding: Spacing.three,
    gap: Spacing.two,
  },
});
