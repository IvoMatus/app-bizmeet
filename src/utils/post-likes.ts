/**
 * "Me gusta" por publicación (T3.3), compartido entre pantallas: el muro, la ficha de empresa y el
 * detalle tienen cada uno su copia de la publicación, y así el like dado en una se ve en las otras.
 * Lo llenan `fetchPostsFeed` y `fetchPost`; se lee con `usePostLike`.
 * Sin imports a propósito: lo prueba `scripts/check-post-likes.mjs`.
 */
export type PostLike = { likesCount: number; likedByMe: boolean };

type Entry = {
  /** Lo último que confirmó la API. */
  server: PostLike;
  /** Lo que pidió el usuario y la API todavía no confirma. undefined = nada en camino. */
  wanted?: boolean;
  /** Lo que se muestra: `server` más lo pedido. */
  shown: PostLike;
  savedAt: number;
};

const NONE: PostLike = { likesCount: 0, likedByMe: false };
// ponytail: crece con cada publicación vista y no se vacía (dos valores por id); podarlo si la app
// llega a quedar abierta con miles.
const entries = new Map<string, Entry>();
const listeners = new Set<() => void>();
let clock = 0;

function save(id: string, server: PostLike, wanted?: boolean) {
  const shown =
    wanted === undefined || wanted === server.likedByMe
      ? server
      : { likesCount: Math.max(0, server.likesCount + (wanted ? 1 : -1)), likedByMe: wanted };
  entries.set(id, { server, wanted, shown, savedAt: ++clock });
  listeners.forEach((listener) => listener());
}

export function subscribeLikes(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getLike(id: string): PostLike {
  return entries.get(id)?.shown ?? NONE;
}

/** Momento en que empieza una lectura de la API: se toma antes del fetch y se pasa a `saveLikes`. */
export function likesClock() {
  return clock;
}

/** Guarda los likes de una lectura. Los que cambiaron mientras la lectura viajaba se dejan como están:
 * la respuesta puede ser de antes del cambio. */
export function saveLikes(posts: ({ id: string } & Partial<PostLike>)[], since: number) {
  for (const { id, likesCount, likedByMe } of posts) {
    const entry = entries.get(id);
    if (entry && (entry.wanted !== undefined || entry.savedAt > since)) continue;
    save(id, { likesCount: likesCount ?? 0, likedByMe: likedByMe ?? false });
  }
}

/**
 * Alterna el like al instante y lo manda a la API. Va un solo pedido a la vez por publicación: los
 * toques que llegan mientras tanto solo cambian lo pedido y, al volver la respuesta, se manda lo
 * último si es distinto de lo enviado. Si falla, queda lo último que confirmó la API y tira el error.
 */
export async function toggleLike(id: string, send: (liked: boolean) => Promise<PostLike>): Promise<void> {
  const entry = entries.get(id);
  save(id, entry?.server ?? NONE, !getLike(id).likedByMe);
  if (entry?.wanted !== undefined) return;

  const current = () => entries.get(id)!;
  try {
    let sent: boolean;
    do {
      sent = current().wanted!;
      try {
        const confirmed = await send(sent);
        save(id, confirmed, current().wanted);
      } catch (e) {
        // Si cambió de idea mientras fallaba, vale lo último que pidió: se manda igual.
        if (current().wanted === sent) throw e;
      }
    } while (current().wanted !== sent);
  } finally {
    save(id, current().server);
  }
}
