import { cargoTexto, type Cargo } from '@/utils/api';

/**
 * Params de `/conversacion/[id]`. Una conversación existente lleva solo `id` (la cabecera viene en
 * GET /conversations/:id/messages). `id = nueva` (desde "Contactar" o un QR escaneado) lleva el
 * destinatario, el preview y la cabecera armada con los datos del post. Strings vacíos = sin dato.
 * `qrToken` (desde un QR escaneado): el primer envío va por POST /conversations/qr (sin cupo ni
 * plan) — en la nueva la crea; en una existente la reutiliza y la marca QR.
 * `borrador`: texto con el que arranca el input (solo la nueva desde un QR, ver qrBorrador).
 */
export type ConversationParams = {
  id: string;
  destUserId?: string;
  destCompanyId?: string;
  requiereCupo?: string;
  saldo?: string;
  empresa?: string;
  verificada?: string;
  persona?: string;
  foto?: string;
  qrToken?: string;
  borrador?: string;
};

/** "Persona • Cargo" (lo que haya: los dos pueden venir null). */
export function personaLine(nombre: string | null | undefined, cargo: Cargo | null | undefined): string {
  return [nombre, cargoTexto(cargo)].filter(Boolean).join(' • ');
}
