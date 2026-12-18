/**
 * Learn more about light and dark modes:
 * https://docs.expo.dev/guides/color-schemes/
 */

import { createContext, useContext } from 'react';

import { Palettes, type PaletteId } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

/** Paleta de la empresa activa, la pone ActiveCompanyProvider. Sin empresa activa (Bienvenida,
 * login, perfil básico) o sin provider → Club. */
export const PaletteContext = createContext<PaletteId>('club');

export function useTheme() {
  const scheme = useColorScheme();
  const theme = scheme === 'unspecified' ? 'light' : scheme;

  return Palettes[useContext(PaletteContext)][theme];
}
