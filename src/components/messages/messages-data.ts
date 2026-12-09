/**
 * Params de `/conversacion/[id]`. Una conversación existente lleva solo `id` (la cabecera viene en
 * GET /conversations/:id/messages). `id = nueva` (desde "Contactar" o un QR escaneado) lleva el
 * destinatario, el preview y la cabecera armada con los datos del post. Strings vacíos = sin dato.
 * `qrToken` (desde un QR escaneado): el primer envío va por POST /conversations/qr (sin cupo ni
 * plan) — en la nueva la crea; en una existente la reutiliza y la marca QR.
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
};

/** "Persona • Cargo" (lo que haya: los dos pueden venir null). */
export function personaLine(nombre: string | null | undefined, cargo: string | null | undefined): string {
  return [nombre, cargo].filter(Boolean).join(' • ');
}
