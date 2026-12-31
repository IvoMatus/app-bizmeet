import * as ImagePicker from 'expo-image-picker';
import { Linking, Platform } from 'react-native';

import { showAlert } from '@/components/ui/app-alert';

/**
 * Foto del documento de identidad, SOLO con la cámara: la galería no se ofrece ni como alternativa,
 * para que no entren imágenes editadas. Devuelve null si la persona cancela o si no se pudo tomar
 * (en ese caso ya se le avisó en pantalla).
 */
export async function takeIdentityPhoto(): Promise<ImagePicker.ImagePickerAsset | null> {
  // En web `launchCameraAsync` abre el selector de archivos: sería la galería con otro nombre.
  if (Platform.OS === 'web') {
    showAlert('Cámara no disponible', 'La foto de tu documento se toma desde la app en tu teléfono.');
    return null;
  }
  try {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      if (permission.canAskAgain) {
        showAlert('Permiso requerido', 'Necesitamos usar la cámara para tomar la foto de tu documento.');
      } else {
        showAlert(
          'Permiso de cámara desactivado',
          'Actívalo en los ajustes del teléfono para tomar la foto de tu documento.',
          [
            { text: 'Cancelar', style: 'cancel' },
            { text: 'Abrir ajustes', onPress: () => Linking.openSettings() },
          ],
        );
      }
      return null;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      cameraType: ImagePicker.CameraType.back,
      quality: 0.8,
    });
    return result.canceled ? null : result.assets[0];
  } catch (e) {
    console.warn('[identidad] no se pudo tomar la foto:', (e as Error).message);
    showAlert('No se pudo tomar la foto', 'Revisa que la cámara funcione y que BizMeet tenga permiso para usarla.');
    return null;
  }
}
