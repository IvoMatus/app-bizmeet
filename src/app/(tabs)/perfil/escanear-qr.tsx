import { useAuth } from '@clerk/expo';
import { requireOptionalNativeModule } from 'expo';
import type { BarcodeScanningResult } from 'expo-camera';
import { router, useIsFocused } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Linking, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BenefitButton } from '@/components/benefits/shared/benefit-button';
import { personaLine, type ConversationParams } from '@/components/messages/messages-data';
import { qrBorrador } from '@/components/messages/qr-borrador';
import { DetailHeader } from '@/components/navigation/detail-header';
import { StatusPill } from '@/components/profile/profile-primitives';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { PersonAvatar } from '@/components/ui/avatar';
import { Spacing } from '@/constants/theme';
import { useActiveCompany } from '@/hooks/use-active-company';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useTheme } from '@/hooks/use-theme';
import { cargoTexto, fetchContactQr, fetchUserProfile, type ContactQrView } from '@/utils/api';

// ponytail: en dev expo-router evalúa TODAS las rutas al arrancar y expo-camera exige su módulo
// nativo al importarse: con un APK/dev client previo a expo-camera se caía la app entera. Pasar a
// import estático cuando todos tengan el APK nuevo.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- require condicional a propósito (ver arriba)
const camera: typeof import('expo-camera') | null = requireOptionalNativeModule('ExpoCamera') ? require('expo-camera') : null;

type Scan =
  | { state: 'scanning' }
  | { state: 'loading' }
  | { state: 'found'; qrToken: string; view: ContactQrView; miNombre: string | null }
  | { state: 'error'; message: string };

/**
 * Escanear el QR de contacto de otra persona (sin diseño en Figma). El QR trae solo el token;
 * GET /contact-qr/:token dice quién es. "Escribir" abre la conversación existente o una nueva
 * que se inicia con POST /conversations/qr (sin cupo, sin reglas de red ni plan). Los errores
 * (410 vencido, 400 inválido/propio, 404 ya no está en la empresa) vienen en español de la API.
 */
export default function EscanearQrScreen() {
  return camera ? (
    <Scanner camera={camera} />
  ) : (
    <Shell>
      <View style={styles.centeredBlock}>
        <Message text="Actualiza BizMeet a la última versión para escanear QR." />
      </View>
    </Shell>
  );
}

function Scanner({ camera }: { camera: typeof import('expo-camera') }) {
  const theme = useTheme();
  const getToken = useAuthToken();
  const { userId } = useAuth();
  const focused = useIsFocused();
  const { active } = useActiveCompany();
  const companyId = active?.company.id;
  const [permission, requestPermission] = camera.useCameraPermissions();
  const [scan, setScan] = useState<Scan>({ state: 'scanning' });
  // onBarcodeScanned dispara varias veces por segundo: el estado no alcanza a cortar la 2ª lectura.
  const busy = useRef(false);

  async function onScanned({ data }: BarcodeScanningResult) {
    if (busy.current || !companyId) return;
    busy.current = true;
    setScan({ state: 'loading' });
    try {
      const token = await getToken();
      if (!token) throw new Error('No se pudo obtener la sesión.');
      const [view, perfil] = await Promise.all([
        fetchContactQr(data, companyId, token),
        // Solo para el borrador del chat: si falla, sale sin nombre en vez de trabar el escaneo.
        userId ? fetchUserProfile(userId, token).catch(() => null) : null,
      ]);
      const miNombre = perfil && [perfil.nombre, perfil.apellidoPaterno].filter(Boolean).join(' ');
      setScan({ state: 'found', qrToken: data, view, miNombre });
    } catch (e) {
      setScan({ state: 'error', message: (e as Error).message });
    }
  }

  function scanAgain() {
    busy.current = false;
    setScan({ state: 'scanning' });
  }

  function write(qrToken: string, view: ContactQrView, miNombre: string | null) {
    // Con chat previo también va `qrToken`: su primer envío lo pasa a QR (sin reglas de plan).
    const params: ConversationParams = view.conversationId
      ? { id: view.conversationId, qrToken }
      : {
          id: 'nueva',
          empresa: view.empresa.name,
          verificada: view.empresa.verified ? '1' : '',
          persona: personaLine(view.persona.nombre, view.persona.cargo),
          foto: view.persona.fotoUrl ?? '',
          destUserId: view.userId,
          destCompanyId: view.companyId,
          qrToken,
          // Solo en la nueva: un chat existente se reabre sin borrador.
          borrador: qrBorrador(miNombre, active?.company.name),
        };
    // Igual que "Contactar": cambia a Mensajes con la bandeja debajo.
    router.push({ pathname: '/conversacion/[id]', params }, { withAnchor: true });
  }

  let body;
  if (!companyId) {
    body = (
      <View style={styles.centeredBlock}>
        <Message text="Necesitas una empresa activa para escanear un QR de contacto." />
      </View>
    );
  } else if (!permission) {
    body = <ActivityIndicator color={theme.accent} style={styles.flex} />;
  } else if (!permission.granted) {
    body = (
      <View style={styles.centeredBlock}>
        <SymbolView tintColor={theme.textMuted} name={{ ios: 'camera', android: 'photo_camera', web: 'photo_camera' }} size={40} />
        <Message
          text={
            permission.canAskAgain
              ? 'Para escanear el QR de otra persona, BizMeet necesita usar la cámara.'
              : 'El permiso de cámara está desactivado. Actívalo en los ajustes del teléfono para escanear QR.'
          }
        />
        {permission.canAskAgain ? (
          <BenefitButton label="Permitir cámara" onPress={requestPermission} />
        ) : (
          <BenefitButton label="Abrir ajustes" variant="outline" onPress={() => Linking.openSettings()} />
        )}
      </View>
    );
  } else if (scan.state === 'scanning') {
    body = (
      <View style={styles.flex}>
        {/* Solo con foco: al cambiar de pestaña la cámara se apaga. */}
        {focused && (
          <camera.CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={onScanned} />
        )}
        <View style={[StyleSheet.absoluteFill, styles.overlay]} pointerEvents="none">
          <View style={[styles.viewfinder, { borderColor: theme.onMedia }]} />
          <View style={[styles.hint, { backgroundColor: theme.mediaScrim }]}>
            <ThemedText type="small" accessibilityLiveRegion="polite" style={{ color: theme.onMedia, textAlign: 'center' }}>
              Apunta la cámara al QR de la otra persona
            </ThemedText>
          </View>
        </View>
      </View>
    );
  } else if (scan.state === 'loading') {
    body = <ActivityIndicator color={theme.accent} accessibilityLabel="Leyendo el QR" style={styles.flex} />;
  } else if (scan.state === 'error') {
    body = (
      <View style={styles.centeredBlock}>
        <SymbolView tintColor={theme.error} name={{ ios: 'exclamationmark.triangle', android: 'error', web: 'error' }} size={40} />
        <ThemedText accessibilityRole="alert" style={[styles.message, { color: theme.textPrimary }]}>
          {scan.message}
        </ThemedText>
        <BenefitButton label="Escanear de nuevo" onPress={scanAgain} />
      </View>
    );
  } else {
    const { view, qrToken, miNombre } = scan;
    body = (
      <View style={styles.centeredBlock}>
        <View
          accessible
          accessibilityLabel={[view.persona.nombre, cargoTexto(view.persona.cargo), view.empresa.name, view.empresa.verified ? 'verificada' : null].filter(Boolean).join(', ')}
          style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.surfaceBorder }]}>
          <PersonAvatar uri={view.persona.fotoUrl} size={88} />
          <View style={styles.identity}>
            <ThemedText type="h3" style={{ color: theme.textPrimary, textAlign: 'center' }}>
              {view.persona.nombre ?? 'Miembro de BizMeet'}
            </ThemedText>
            {!!view.persona.cargo && (
              <ThemedText type="small" style={{ color: theme.textMuted, textAlign: 'center' }}>
                {cargoTexto(view.persona.cargo)}
              </ThemedText>
            )}
          </View>
          <View style={styles.company}>
            <ThemedText type="smallBold" style={{ color: theme.textPrimary, flexShrink: 1, textAlign: 'center' }}>
              {view.empresa.name}
            </ThemedText>
            {view.empresa.verified && <StatusPill label="Verificada" variant="success" />}
          </View>
        </View>
        <BenefitButton
          label="Escribir"
          icon={{ ios: 'bubble.left', android: 'chat_bubble_outline', web: 'chat_bubble' }}
          onPress={() => write(qrToken, view, miNombre)}
          style={styles.stretch}
        />
        <BenefitButton label="Escanear otro QR" variant="outline" onPress={scanAgain} style={styles.stretch} />
      </View>
    );
  }

  return <Shell>{body}</Shell>;
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <ThemedView type="screenBackground" style={styles.flex}>
      <SafeAreaView edges={['top']} style={styles.flex}>
        <DetailHeader title="Escanear QR" />
        {children}
      </SafeAreaView>
    </ThemedView>
  );
}

function Message({ text }: { text: string }) {
  const theme = useTheme();
  return <ThemedText style={[styles.message, { color: theme.textMuted }]}>{text}</ThemedText>;
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  centeredBlock: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
    padding: Spacing.four,
  },
  message: {
    textAlign: 'center',
  },
  overlay: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.four,
    padding: Spacing.four,
  },
  viewfinder: {
    width: 240,
    height: 240,
    borderWidth: 3,
    borderRadius: 16,
  },
  hint: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: 8,
  },
  card: {
    alignSelf: 'stretch',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.four,
    borderRadius: 16,
    borderWidth: 1,
  },
  identity: {
    alignItems: 'center',
    gap: Spacing.half,
  },
  company: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  stretch: {
    alignSelf: 'stretch',
  },
});
