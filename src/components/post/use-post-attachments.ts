import * as ImagePicker from 'expo-image-picker';
import { useCallback, useState } from 'react';

import { useAuthToken } from '@/hooks/use-auth-token';

import { showAlert } from '@/components/ui/app-alert';
import { uploadPostMedia, type AdjuntoView } from '@/utils/api';
import { createVideoPoster } from '@/utils/video-poster';

export type AttachmentStatus = 'uploading' | 'done' | 'error';

export type PostAttachment = {
  uri: string;
  tipo: AdjuntoView['tipo'];
  mimeType: string;
  /** Solo video: duración en ms (la da el picker). */
  durationMs?: number | null;
  key: string | null;
  url?: string;
  /** Solo video con portada: la key que se manda al publicar y la imagen para la vista previa. */
  posterKey?: string;
  posterUrl?: string;
  status: AttachmentStatus;
  error?: string;
};

/** POST /posts/media: máximo 3 adjuntos por publicación (ArrayMaxSize del DTO), de los cuales 1 video. */
export const MAX_ATTACHMENTS = 3;

/**
 * Límites del video. El peso lo fija la API (50 MB en `post.controller.ts`, el archivo pasa por la
 * memoria del servidor y se guarda tal cual, sin recomprimir). La duración la fija el producto: 60 s
 * alcanza para una demo de producto o servicio y, con lo que graba un celular en 720p, entra en
 * los 50 MB. A 1080p un celular graba ~2 MB/s, así que un video largo en alta calidad se rechaza
 * por peso con un mensaje claro en vez de fallar contra la API.
 * ponytail: sin compresión en el cliente; sumarla (o subida directa a Spaces) si 50 MB queda corto.
 */
export const MAX_VIDEO_SECONDS = 60;
const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
const VIDEO_MIME_TYPES = ['video/mp4', 'video/quicktime'];

/** Motivo para rechazar el video antes de subirlo, o null si cumple los límites. */
function videoProblem(asset: ImagePicker.ImagePickerAsset): string | null {
  if (!asset.mimeType || !VIDEO_MIME_TYPES.includes(asset.mimeType)) return 'El video tiene que ser MP4 o MOV.';
  if (asset.duration != null && asset.duration > MAX_VIDEO_SECONDS * 1000) {
    return `El video dura ${Math.round(asset.duration / 1000)} s y el máximo es ${MAX_VIDEO_SECONDS} s. Recórtalo antes de subirlo.`;
  }
  if (asset.fileSize != null && asset.fileSize > MAX_VIDEO_BYTES) {
    return `El video pesa ${Math.round(asset.fileSize / 1024 / 1024)} MB y el máximo es 50 MB. Recórtalo o grábalo en menor calidad.`;
  }
  return null;
}

/**
 * Estado de los adjuntos de una publicación en progreso. A diferencia del `PhotoPicker`
 * original, un fallo de `POST /posts/media` (p.ej. 404 mientras no exista en backend-dev) NO
 * borra el adjunto de la UI — queda con `status: 'error'` para mostrar retry, en vez de desaparecer.
 */
export function usePostAttachments(companyId: string) {
  const getToken = useAuthToken();
  const [attachments, setAttachments] = useState<PostAttachment[]>([]);

  const upload = useCallback(
    async ({ uri, mimeType, tipo, durationMs }: Pick<PostAttachment, 'uri' | 'mimeType' | 'tipo' | 'durationMs'>) => {
      const update = (changes: Partial<PostAttachment>) =>
        setAttachments((prev) => prev.map((a) => (a.uri === uri ? { ...a, ...changes } : a)));
      update({ status: 'uploading', error: undefined });
      try {
        const token = await getToken();
        if (!token) throw new Error('No se pudo obtener la sesión.');
        // Portada del video: opcional, si falla sacarla o subirla el video se publica sin ella.
        const uploadPoster = async () => {
          const posterUrl = await createVideoPoster(uri, durationMs);
          update({ posterUrl });
          return (await uploadPostMedia(companyId, posterUrl, 'image/jpeg', token)).key;
        };
        const [adjunto, posterKey] = await Promise.all([
          uploadPostMedia(companyId, uri, mimeType, token),
          tipo === 'VIDEO'
            ? uploadPoster().catch((e: Error) => {
                console.warn('[post] video sin portada:', e.message);
                return undefined;
              })
            : undefined,
        ]);
        // Sin `posterKey` no se muestra tampoco en la vista previa: se ve lo que se va a publicar.
        update({ key: adjunto.key, url: adjunto.url, status: 'done', ...(!posterKey && { posterUrl: undefined }), posterKey });
      } catch (e) {
        update({ status: 'error', error: (e as Error).message });
      }
    },
    [companyId, getToken]
  );

  const start = useCallback(
    (attachment: Omit<PostAttachment, 'key' | 'status'>) => {
      setAttachments((prev) => [...prev, { ...attachment, key: null, status: 'uploading' }]);
      upload(attachment);
    },
    [upload]
  );

  const add = useCallback(async () => {
    if (attachments.length >= MAX_ATTACHMENTS) return;
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      showAlert('Permiso requerido', 'Necesitamos acceso a tus fotos para subir imágenes a la publicación.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (result.canceled) return;
    const asset = result.assets[0];
    start({ uri: asset.uri, tipo: 'IMAGEN', mimeType: asset.mimeType ?? 'image/jpeg' });
  }, [attachments.length, start]);

  /** Un solo video por publicación, de la galería o grabado con la cámara del sistema. */
  const addVideo = useCallback(
    async (source: 'library' | 'camera') => {
      if (attachments.length >= MAX_ATTACHMENTS || attachments.some((a) => a.tipo === 'VIDEO')) return;
      const permission =
        source === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        showAlert(
          'Permiso requerido',
          source === 'camera'
            ? 'Necesitamos acceso a la cámara para grabar el video.'
            : 'Necesitamos acceso a tu galería para elegir el video.'
        );
        return;
      }
      // videoMaxDuration corta la grabación (si la app de cámara lo respeta); de la galería se valida después.
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['videos'], videoMaxDuration: MAX_VIDEO_SECONDS };
      const result =
        source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
      if (result.canceled) return;
      const asset = result.assets[0];
      const problem = videoProblem(asset);
      if (problem) {
        showAlert('No se puede subir el video', problem);
        return;
      }
      start({ uri: asset.uri, tipo: 'VIDEO', mimeType: asset.mimeType!, durationMs: asset.duration });
    },
    [attachments, start]
  );

  /** Edición: arranca con los adjuntos ya guardados (subidos: `done` con su key; `url` firmada para verlos). */
  const seed = useCallback((adjuntos: AdjuntoView[]) => {
    setAttachments(adjuntos.map((a) => ({ ...a, uri: a.url ?? a.key, mimeType: '', status: 'done' })));
  }, []);

  const remove = useCallback((uri: string) => {
    setAttachments((prev) => prev.filter((a) => a.uri !== uri));
  }, []);

  const retry = useCallback(
    (uri: string) => {
      const attachment = attachments.find((a) => a.uri === uri);
      if (attachment) upload(attachment);
    },
    [attachments, upload]
  );

  return {
    attachments,
    add,
    addVideo,
    remove,
    retry,
    seed,
    uploading: attachments.some((a) => a.status === 'uploading'),
  };
}
