import type { Cargo, MyCompany, MyInvitationView, RolEmpresa } from '@/utils/api';

/** Invitación pendiente recibida por el usuario (GET /invitations/mine). El mock original del
 * Figma traía industry/location/verified/invitedByName/invitedByRole/message/privileges — nada
 * de eso existe en el backend hoy, así que la card quedó con los campos reales. */
export type PendingInvitation = {
  id: string;
  companyName: string;
  proposedRole: RolEmpresa;
  /** Cargo asignado por quien invita (Gerente · Finanzas); null si no asignó. */
  cargo: Cargo | null;
  /** null: no vence. */
  venceEn: string | null;
};

export function toPendingInvitation(v: MyInvitationView): PendingInvitation {
  // ponytail: la API vieja manda 9999-12-31 en vez de null para "no vence"; sacar este chequeo
  // cuando esté desplegado GET /invitations/mine con `venceEn: null`.
  const venceEn = v.venceEn && new Date(v.venceEn).getUTCFullYear() < 9999 ? v.venceEn : null;
  // `?? null`: mientras el backend no mande `cargo`, llega undefined.
  return { id: v.id, companyName: v.companyName ?? 'Empresa', proposedRole: v.rol, cargo: v.cargo ?? null, venceEn };
}

/** "Vence en N días"; null si la invitación no vence (no se muestra nada). */
export function venceLabel(venceEn: string | null): string | null {
  if (venceEn === null) return null;
  const dias = Math.max(0, Math.ceil((Date.parse(venceEn) - Date.now()) / (24 * 60 * 60 * 1000)));
  return `Vence en ${dias} día${dias === 1 ? '' : 's'}`;
}

/** Empresa a la que el usuario está vinculado (GET /companies/mine). Sin `invitedByName` —
 * tampoco existe en el backend. */
export type LinkedCompany = {
  id: string;
  companyName: string;
  kind: 'titular' | 'invitado';
  role: RolEmpresa;
  /** Cargo del usuario en esta empresa; null si no tiene. */
  cargo: Cargo | null;
  planLabel: string;
};

export function toLinkedCompany(v: MyCompany): LinkedCompany {
  return {
    id: v.company.id,
    companyName: v.company.name,
    kind: v.rol === 'ADMINISTRADOR' ? 'titular' : 'invitado',
    role: v.rol,
    cargo: v.cargo ?? null,
    // `company.plan` es el código del plan en texto plano (confirmado con backend-dev).
    planLabel: v.company.plan as unknown as string,
  };
}
