import { useAuth } from '@clerk/expo';
import { router, useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { personaLine, type ConversationParams } from '@/components/messages/messages-data';
import { PlanNotice } from '@/components/messages/quota-card';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useActiveCompany } from '@/hooks/use-active-company';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useTheme } from '@/hooks/use-theme';
import { previewConversation, type Cargo, type PreviewConversation } from '@/utils/api';

const NO_QUOTA = 'Sin cupos de conversación este mes.';

type ContactButtonProps = {
  destinatario: { userId: string; companyId: string };
  /** Cabecera de la conversación nueva: todavía no hay GET de mensajes que la traiga. */
  empresa: { name: string; verified: boolean };
  persona: { nombre: string | null; cargo?: Cargo | null; fotoUrl?: string | null };
  /** Botón chico dentro de la fila de una persona (Equipo de la ficha de empresa). */
  compact?: boolean;
};

/**
 * "Contactar" a una persona de otra empresa (autor de una publicación, equipo de la ficha; sin
 * diseño en Figma). Oculto sin empresa activa, si el destino es la empresa activa o el propio
 * usuario. Se habilita según GET /conversations/preview (no según `derechos`: con saldo 0 igual se
 * puede contactar a la 2ª/3ª persona de una empresa ya pagada); se vuelve a pedir al tomar foco,
 * así al volver de iniciarla abre la existente.
 */
export function ContactButton({ destinatario, empresa, persona, compact = false }: ContactButtonProps) {
  const theme = useTheme();
  const getToken = useAuthToken();
  const { userId } = useAuth();
  const { active, context } = useActiveCompany();
  const companyId = active?.company.id;
  const { userId: destUserId, companyId: destCompanyId } = destinatario;
  const hidden = !companyId || destCompanyId === companyId || destUserId === userId;
  const [preview, setPreview] = useState<PreviewConversation | null>(null);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (hidden) return;
      let cancelled = false;
      getToken()
        .then((token) => {
          if (!token) throw new Error('No se pudo obtener la sesión.');
          return previewConversation(companyId, { userId: destUserId, companyId: destCompanyId }, token);
        })
        .then((next) => {
          if (cancelled) return;
          setPreview(next);
          setError(null);
        })
        .catch((e: Error) => !cancelled && setError(e.message));
      return () => {
        cancelled = true;
      };
    }, [hidden, companyId, destUserId, destCompanyId, getToken])
  );

  if (hidden) return null;

  const enabled = !!preview?.puedeIniciar && !error;
  const noQuota = !!preview && !preview.puedeIniciar;

  function onPress() {
    if (!preview) return;
    const params: ConversationParams = preview.conversationId
      ? { id: preview.conversationId }
      : {
          id: 'nueva',
          empresa: empresa.name,
          verificada: empresa.verified ? '1' : '',
          persona: personaLine(persona.nombre, persona.cargo),
          foto: persona.fotoUrl ?? '',
          destUserId,
          destCompanyId,
          requiereCupo: preview.requiereCupo ? '1' : '',
          saldo: preview.saldo === null ? '' : String(preview.saldo),
        };
    // withAnchor: la bandeja queda debajo aunque Mensajes no se haya abierto (si no, "atrás" volvía a Inicio).
    router.push({ pathname: '/conversacion/[id]', params }, { withAnchor: true });
  }

  const button = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={compact && persona.nombre ? `Contactar a ${persona.nombre} de ${empresa.name}` : `Contactar a ${empresa.name}`}
      accessibilityHint={error ?? (noQuota ? NO_QUOTA : undefined)}
      accessibilityState={{ disabled: !enabled, busy: !preview && !error }}
      disabled={!enabled}
      // compact: 36 visibles + 4 por lado = 44 de área táctil.
      hitSlop={compact ? Spacing.one : Spacing.half}
      onPress={onPress}
      style={[styles.button, compact && styles.compact, { borderColor: theme.accentText, opacity: enabled ? 1 : 0.5 }]}>
      <SymbolView
        tintColor={theme.accentText}
        name={{ ios: 'bubble.left', android: 'chat_bubble_outline', web: 'chat_bubble' }}
        size={compact ? 16 : 18}
      />
      <ThemedText type="smallBold" style={{ color: theme.accentText }}>
        Contactar
      </ThemedText>
    </Pressable>
  );
  const notice = error ? (
    // Error del preview: plan sin el derecho (403) → CTA de plan; destinatario no recibe (403) / fuera de red (404) → solo el mensaje.
    <PlanNotice message={error} planCta={context?.derechos['start-conversation']?.motivo === 'PLAN'} />
  ) : noQuota ? (
    <PlanNotice message={NO_QUOTA} planCta />
  ) : null;

  // compact: va dentro de la fila de la persona (con `flexWrap: 'wrap'`); el aviso ocupa el 100%
  // y cae debajo de la fila (ver PersonRow en screens/empresa/detalle.tsx).
  if (compact) {
    return (
      <>
        {button}
        {notice && <View style={styles.compactNotice}>{notice}</View>}
      </>
    );
  }
  return (
    <View style={styles.container}>
      {button}
      {notice}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.two,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    minHeight: 44,
    borderRadius: 8,
    borderWidth: 1.5,
  },
  // Angosto para dejarle ancho al nombre y cargo de la fila del equipo.
  compact: {
    minHeight: 36,
    paddingHorizontal: Spacing.two,
    gap: Spacing.one,
  },
  compactNotice: {
    flexBasis: '100%',
  },
});
