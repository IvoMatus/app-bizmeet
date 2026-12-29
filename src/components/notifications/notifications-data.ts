import { PAGOS_HABILITADOS } from '@/constants/features';
import type { NotificationItemStatus, NotificationItemType, NotificationItemView } from '@/utils/api';

export type NotificationType = NotificationItemType;
export type NotificationStatus = NotificationItemStatus;

export type AppNotification = {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  /** ISO — se formatea con `timeAgo` (ver post-data.ts) en la card. */
  createdAt: string;
  read: boolean;
  status?: NotificationStatus;
  actionLabel?: string;
  actionRoute?: string;
  /** Empresa con la que hay que abrir `actionRoute` (se activa antes de navegar). */
  actionCompanyId?: string;
};

/**
 * `GET /notifications` no manda `actionLabel`/`actionRoute` a propósito (el backend no se
 * acopla a la navegación del front) — se arman acá a partir de `type`/`companyId`/`invitationId`.
 * `team` y `verification` quedan sin acción: son informativos. Un tipo que esta versión no conoce, también.
 */
function actionFor(item: NotificationItemView): Pick<AppNotification, 'actionLabel' | 'actionRoute' | 'actionCompanyId'> {
  switch (item.type) {
    case 'invitation':
      return { actionLabel: 'Ver invitación', actionRoute: '/perfil/invitaciones' };
    case 'payment':
      if (!PAGOS_HABILITADOS) return {};
      return { actionLabel: 'Ver pagos', actionRoute: `/perfil/pagos?companyId=${item.companyId}` };
    case 'comment':
      if (!item.postId) return {};
      return { actionLabel: 'Ver publicación', actionRoute: `/publicacion/${item.postId}?comentarios=1`, actionCompanyId: item.companyId };
    default:
      return {};
  }
}

export function toAppNotification(item: NotificationItemView): AppNotification {
  return {
    id: item.id,
    type: item.type,
    title: item.title,
    body: item.body,
    createdAt: item.createdAt,
    read: item.read,
    status: item.status,
    ...actionFor(item),
  };
}

export function unreadCount(notifications: AppNotification[]): number {
  return notifications.filter((n) => !n.read).length;
}
