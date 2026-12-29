import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { createVideoPlayer } from 'expo-video';

/** Lado mayor de la portada: alcanza para el ancho de un celular y pesa muy poco como JPG. */
const MAX_SIDE = 1280;

/**
 * Saca un fotograma de un video local y lo guarda como JPG; devuelve su URI. Lo toma al segundo 1
 * (muchos videos empiezan en negro) o a la mitad si dura menos de 2 s. `expo-video` da la imagen solo
 * en memoria: `expo-image-manipulator` es lo que la pasa a un archivo para poder subirla.
 */
export async function createVideoPoster(videoUri: string, durationMs?: number | null): Promise<string> {
  const player = createVideoPlayer(videoUri);
  try {
    const seconds = durationMs ? Math.min(1, durationMs / 2000) : 0;
    const [frame] = await player.generateThumbnailsAsync(seconds, { maxWidth: MAX_SIDE, maxHeight: MAX_SIDE });
    const image = await ImageManipulator.manipulate(frame).renderAsync();
    return (await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 })).uri;
  } finally {
    player.release();
  }
}
