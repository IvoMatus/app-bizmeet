import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BenefitButton } from '@/components/benefits/shared/benefit-button';
import { DetailHeader } from '@/components/navigation/detail-header';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useActiveCompany } from '@/hooks/use-active-company';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useTheme } from '@/hooks/use-theme';
import { createContactQr, type ContactQr } from '@/utils/api';

/** Se pide uno nuevo este tiempo antes de `expiresAt`: alcanza para que quien lo está escaneando
 * termine de leerlo antes de que venza. */
const RENEW_BEFORE_MS = 30_000;
// ponytail: confía en el reloj del teléfono contra `expiresAt` del server. Si el reloj está muy
// adelantado, el piso evita pedir en loop; si está atrasado, el otro ve "QR vencido" y esta
// pantalla lo renueva tarde. Si pasa, calcular el TTL con el header `Date` de la respuesta.
const MIN_RENEW_MS = 15_000;

/**
 * Mi QR de contacto (sin diseño en Figma). Para mostrar en persona: quien lo escanea con la app
 * abre un chat con este usuario y su empresa activa, sin reglas de red ni de plan ni cupo. El QR
 * lleva solo el token y se renueva solo mientras la pantalla tiene foco.
 */
export default function MiQrScreen() {
  const theme = useTheme();
  const getToken = useAuthToken();
  const { width } = useWindowDimensions();
  const { nombre } = useLocalSearchParams<{ nombre?: string }>();
  const { active } = useActiveCompany();
  const companyId = active?.company.id;
  // De qué empresa es el QR mostrado: al cambiar la empresa activa no se muestra el anterior.
  const [qr, setQr] = useState<(ContactQr & { companyId: string }) | null>(null);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!companyId) return;
      let cancelled = false;
      let timer: ReturnType<typeof setTimeout> | undefined;
      async function renew() {
        try {
          const token = await getToken();
          if (!token) throw new Error('No se pudo obtener la sesión.');
          const next = await createContactQr(companyId!, token);
          if (cancelled) return;
          setQr({ ...next, companyId: companyId! });
          setError(null);
          timer = setTimeout(renew, Math.max(new Date(next.expiresAt).getTime() - Date.now() - RENEW_BEFORE_MS, MIN_RENEW_MS));
        } catch (e) {
          if (cancelled) return;
          // Sin red un rato: se reintenta solo (la pantalla queda abierta mostrándose).
          setError((e as Error).message);
          timer = setTimeout(renew, MIN_RENEW_MS);
        }
      }
      renew();
      return () => {
        cancelled = true;
        clearTimeout(timer);
      };
    }, [companyId, getToken])
  );

  const shown = qr && qr.companyId === companyId ? qr : null;
  // Ancho de pantalla menos padding de la pantalla, la tarjeta y el marco blanco; tope 260.
  const size = Math.min(width - 2 * (Spacing.three + Spacing.four + Spacing.three), 260);

  return (
    <ThemedView type="screenBackground" style={styles.flex}>
      <SafeAreaView edges={['top']} style={styles.flex}>
        <DetailHeader title="Mi QR" />
        <ScrollView contentContainerStyle={styles.content}>
          {!active ? (
            <ThemedText style={[styles.centered, { color: theme.textMuted }]}>Necesitas una empresa activa para mostrar tu QR.</ThemedText>
          ) : (
            <>
              <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.surfaceBorder }]}>
                <View
                  accessible
                  accessibilityRole="image"
                  accessibilityLabel={shown ? 'Tu código QR de contacto' : error ? `${error} Reintentando` : 'Generando tu código QR'}
                  style={[styles.qrFrame, { width: size + 2 * Spacing.three, height: size + 2 * Spacing.three, backgroundColor: theme.qrBackground }]}>
                  {shown ? (
                    <QRCode value={shown.token} size={size} color={theme.qrForeground} backgroundColor={theme.qrBackground} />
                  ) : error ? (
                    <ThemedText type="small" accessibilityLiveRegion="polite" style={[styles.retry, { color: theme.qrForeground }]}>
                      {error} Reintentando…
                    </ThemedText>
                  ) : (
                    <ActivityIndicator color={theme.accentSolid} />
                  )}
                </View>
                <View style={styles.identity}>
                  {!!nombre && (
                    <ThemedText type="h3" style={{ color: theme.textPrimary, textAlign: 'center' }}>
                      {nombre}
                    </ThemedText>
                  )}
                  <ThemedText type="small" style={{ color: theme.textMuted, textAlign: 'center' }}>
                    {active.company.name}
                  </ThemedText>
                </View>
              </View>
              <ThemedText type="small" style={{ color: theme.textMuted, textAlign: 'center' }}>
                Muéstralo en persona: quien lo escanee con BizMeet podrá escribirte sin usar cupos. Se renueva solo cada pocos minutos.
              </ThemedText>
              <BenefitButton
                label="Escanear QR"
                icon={{ ios: 'qrcode.viewfinder', android: 'qr_code_scanner', web: 'qr_code_scanner' }}
                onPress={() => router.push('/perfil/escanear-qr')}
              />
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    padding: Spacing.three,
    gap: Spacing.three,
  },
  card: {
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.four,
    borderRadius: 16,
    borderWidth: 1,
  },
  qrFrame: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },
  retry: {
    padding: Spacing.three,
    textAlign: 'center',
  },
  identity: {
    alignItems: 'center',
    gap: Spacing.half,
  },
  centered: {
    textAlign: 'center',
    marginTop: Spacing.five,
  },
});
