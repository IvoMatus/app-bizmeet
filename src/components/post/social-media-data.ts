import type { SocialMediaKey } from '@/utils/api';

export const SOCIAL_MEDIA_LABEL: Record<SocialMediaKey, string> = {
  linkedin: 'LinkedIn',
  instagram: 'Instagram',
  facebook: 'Facebook',
  x: 'X / Twitter',
  tiktok: 'TikTok',
  youtube: 'YouTube',
  website: 'Sitio web',
};

/** Ver Publicación (Figma 2043:2176): estas van como fila grande; el resto, como tile. */
export const SOCIAL_MEDIA_ROWS: readonly SocialMediaKey[] = ['linkedin', 'youtube', 'website'];

const AT_HANDLE: readonly SocialMediaKey[] = ['instagram', 'x', 'tiktok'];

/** Host sin protocolo ni "www." (acme.mx). */
export function urlHost(url: string): string {
  return url.replace(/^[a-z]+:\/\//i, '').split(/[/?#]/)[0].replace(/^www\./i, '');
}

/**
 * La API solo manda la URL: el handle se deriva de ella. Último segmento no vacío del path, sin
 * query; instagram/x/tiktok con "@" (si no lo trae), el resto tal cual; sin path, el host.
 * ponytail: heurística por regex (RN no implementa `URL.pathname`). Self-check: ver abajo.
 */
export function socialHandle(key: SocialMediaKey, url: string): string {
  const last = url
    .replace(/^[a-z]+:\/\//i, '')
    .replace(/[?#].*$/, '')
    .split('/')
    .slice(1)
    .filter(Boolean)
    .at(-1);
  if (!last) return urlHost(url);
  return AT_HANDLE.includes(key) && !last.startsWith('@') ? `@${last}` : last;
}

if (__DEV__) {
  const check = (got: string, want: string) => {
    if (got !== want) console.error(`socialHandle: "${got}" !== "${want}"`);
  };
  check(socialHandle('instagram', 'https://instagram.com/horizon.const'), '@horizon.const');
  check(socialHandle('tiktok', 'https://www.tiktok.com/@foo'), '@foo');
  check(socialHandle('facebook', 'https://facebook.com/HorizonCorp/'), 'HorizonCorp');
  check(socialHandle('x', 'https://x.com/foo?s=20'), '@foo');
  check(socialHandle('x', 'https://x.com'), 'x.com');
  check(urlHost('https://www.acme.mx/es'), 'acme.mx');
}
