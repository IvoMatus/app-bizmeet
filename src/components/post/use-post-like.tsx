import { SymbolView } from 'expo-symbols';
import { useSyncExternalStore } from 'react';
import { SvgXml } from 'react-native-svg';

import { showAlert } from '@/components/ui/app-alert';
import { useActiveCompany } from '@/hooks/use-active-company';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useTheme } from '@/hooks/use-theme';
import { likePost, unlikePost } from '@/utils/api';
import { getLike, subscribeLikes, toggleLike } from '@/utils/post-likes';

/**
 * "Me gusta" de una publicación (T3.3) para su botón. Es por persona: no cambia con la empresa activa,
 * que solo decide si se puede reaccionar (mismo permiso que comentar). Sin permiso, `onPress` es
 * undefined y `label` lo dice.
 */
export function usePostLike(postId: string) {
  const getToken = useAuthToken();
  const { active, context } = useActiveCompany();
  const { likesCount, likedByMe } = useSyncExternalStore(subscribeLikes, () => getLike(postId), () => getLike(postId));
  const companyId = active?.company.id;
  const canLike = !!companyId && context?.derechos.comment?.permitida !== false;

  function onPress() {
    if (!companyId) return;
    toggleLike(postId, async (liked) => {
      const token = await getToken();
      if (!token) throw new Error('No se pudo obtener la sesión.');
      return (liked ? likePost : unlikePost)(postId, companyId, token);
    }).catch((e: Error) => showAlert('No se pudo actualizar tu Me gusta', e.message));
  }

  const total = likesCount ? `, ${likesCount} persona${likesCount === 1 ? '' : 's'}` : '';
  return {
    count: likesCount,
    liked: likedByMe,
    label: `Me gusta${total}${canLike ? '' : '. No disponible para tu empresa'}`,
    onPress: canLike ? onPress : undefined,
  };
}

/** Corazón del "Me gusta": contorno, o relleno y con color. En Android y web el relleno es un SVG (el
 * mismo trazo de `favorite`): la fuente de expo-symbols solo trae contornos. */
export function LikeIcon({ liked, size }: { liked: boolean; size: number }) {
  const theme = useTheme();
  if (!liked) {
    return <SymbolView tintColor={theme.textMuted} name={{ ios: 'heart', android: 'favorite_border', web: 'favorite' }} size={size} />;
  }
  return (
    <SymbolView
      tintColor={theme.like}
      name={{ ios: 'heart.fill' }}
      size={size}
      fallback={<SvgXml xml={HEART_FILLED.replace('currentColor', theme.like)} width={size} height={size} />}
    />
  );
}

const HEART_FILLED =
  '<svg viewBox="0 -960 960 960"><path fill="currentColor" d="m480-120-58-52q-101-91-167-157T150-447.5Q111-500 95.5-544T80-634q0-94 63-157t157-63q52 0 99 22t81 62q34-40 81-62t99-22q94 0 157 63t63 157q0 46-15.5 90T810-447.5Q771-395 705-329T538-172l-58 52Z"/></svg>';
