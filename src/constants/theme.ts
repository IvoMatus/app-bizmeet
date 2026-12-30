/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://reactnativeunistyles.vercel.app), etc.
 */

import '@/global.css';

import { Platform, type TextStyle } from 'react-native';

// Bienvenida (welcome.tsx): pantalla siempre oscura sobre la foto de fondo, igual en claro y
// oscuro — por eso un solo objeto que se esparce en los dos modos. Paleta slate/sky/emerald/
// amber/purple de Tailwind del diseño; el par chip/ícono de "Rubro" y "Match" está cruzado a
// propósito (así se ve hoy).
const WelcomeColors = {
  welcomeBackground: '#020617',
  welcomeScrimTop: 'rgba(2, 6, 23, 0.6)',
  welcomeScrimMid: 'rgba(2, 6, 23, 0.4)',
  welcomeScrimClear: 'rgba(2, 6, 23, 0)',
  welcomePanelTop: 'rgba(15, 23, 42, 0.88)',
  welcomePanelBottom: 'rgba(10, 17, 32, 0.97)',
  welcomePanelBorder: 'rgba(255, 255, 255, 0.2)',
  welcomeHandle: 'rgba(255, 255, 255, 0.3)',
  welcomeLogoCard: 'rgba(15, 23, 42, 0.65)',
  welcomeLogoBorder: 'rgba(255, 255, 255, 0.12)',
  welcomeSubtitle: 'rgba(203, 213, 225, 0.8)',
  welcomeGoogleLabel: '#0f172a',
  welcomeButton: 'rgba(30, 41, 59, 0.8)',
  welcomeButtonBorder: 'rgba(255, 255, 255, 0.15)',
  welcomeKeyChip: 'rgba(255, 255, 255, 0.1)',
  welcomeText: '#e2e8f0',
  welcomeFooter: '#94a3b8',
  welcomeArrowIcon: '#7dd3fc',
  welcomeArrowChip: 'rgba(14, 165, 233, 0.2)',
  welcomeSkyIcon: '#38bdf8',
  welcomeSkySoft: 'rgba(14, 165, 233, 0.15)',
  welcomeSkyBorder: 'rgba(56, 189, 248, 0.3)',
  welcomeEmeraldIcon: '#34d399',
  welcomeEmeraldSoft: 'rgba(16, 185, 129, 0.15)',
  welcomeEmeraldBorder: 'rgba(52, 211, 153, 0.3)',
  welcomeAmberIcon: '#fbbf24',
  welcomeAmberSoft: 'rgba(245, 158, 11, 0.15)',
  welcomeAmberBorder: 'rgba(251, 191, 36, 0.3)',
  welcomePurpleIcon: '#d8b4fe',
  welcomePurpleSoft: 'rgba(168, 85, 247, 0.15)',
  welcomePurpleBorder: 'rgba(192, 132, 252, 0.3)',
} as const;

export const Colors = {
  // T1.7 (AA): error/textMuted/warning/eyebrow/warningText ajustados (mismo tono, apenas más
  // oscuros en claro / más claros en oscuro) para llegar a 4.5:1 como texto sobre todos los fondos
  // de la app (screenBackground/card/cardElevated/surface/surfaceInset y sus *Soft).
  // ponytail: `accent` y `success` en claro siguen sin llegar a 4.5:1 como texto chico — son
  // colores de marca que también rellenan botones/chips con texto blanco; cambiarlos es decisión
  // de diseño. Para texto chico acento ya existe `accentText`.
  light: {
    text: '#000000',
    background: '#ffffff',
    backgroundElement: '#F0F0F3',
    backgroundSelected: '#E0E1E6',
    textSecondary: '#60646C',
    error: '#cc2a1e',
    // Registration/onboarding ("BizAINet" fintech) palette — derived light equivalents of the
    // dark-only Figma design (see dark below), kept on the same cyan/navy brand hue.
    screenBackground: '#f4f9fc',
    card: '#eef6fa',
    cardElevated: '#e2eef5',
    accent: '#1d96ac',
    accentStrong: '#0c6e7f',
    textMuted: '#526e87',
    success: '#2abb22',
    successStrong: '#1f8f19',
    warning: '#936019',
    border: 'rgba(29, 150, 172, 0.18)',
    // Perfil (Figma "Ver/Editar Perfil", modo claro)
    textPrimary: '#0c1d32',
    surface: '#ffffff',
    surfaceBorder: '#e1e8f0',
    surfaceInset: '#f4f7fa',
    navBackground: 'rgba(255, 255, 255, 0.95)',
    eyebrow: '#1b7c16',
    successSurface: '#ddf5db',
    successBorder: 'rgba(42, 187, 34, 0.3)',
    buttonDark: '#0c1d32',
    onButtonDark: '#ffffff',
    accentSoft: 'rgba(29, 150, 172, 0.15)',
    // Texto acento chico sobre card/surface (subtítulos, botón outline): `accent` no llega a 4.5:1
    // sobre fondo claro, así que en claro es `accentStrong` y en oscuro `accent`.
    accentText: '#0c6e7f',
    // Mis Empresas (Figma "Mis Empresas - Listado Corporativo", modo claro)
    offerSoft: 'rgba(12, 110, 127, 0.1)',
    offerIconSoft: 'rgba(12, 110, 127, 0.2)',
    seekSoft: 'rgba(31, 143, 25, 0.1)',
    seekIconSoft: 'rgba(31, 143, 25, 0.2)',
    // Equipo y Contactos / Invitaciones Corporativas (Figma 2006:5286 / 2046:847, modo claro):
    // ámbar y rojo "pendiente/cancelar" del diseño no coinciden con `warning`/`error` de arriba
    // (son tonos Tailwind amber-500/600/100/200/50 y red-600, no los de BizAInet) — nuevos
    // tokens en vez de hex sueltos en los componentes. El verde "Propietario"/"EMPRESA
    // TITULAR" del mismo frame (#10b981) SÍ se normalizó a `success` (decisión de diseño,
    // ver commit) en lugar de agregarse como token aparte.
    warningAccent: '#f59e0b',
    warningText: '#9e5703',
    warningSoft: '#fef3c7',
    warningBorder: '#fde68a',
    warningSurface: '#fffbeb',
    errorSoft: '#fef2f2',
    errorBorder: '#fca5a5',
    // "Me gusta" dado: corazón y número. Mismo rojo que `error` (AA como texto), con token propio para
    // que no dependa del color de los errores.
    like: '#cc2a1e',
    // Muro/Inicio (Figma 2043:1778 claro / 2043:3343 oscuro): fondo de la tarjeta de post y texto
    // de cuerpo (descripción, etiqueta secundaria) — azul intermedio entre textPrimary y textMuted.
    feedCard: '#ffffff',
    textBody: '#3a5878',
    // Color de la sombra de la tarjeta del feed (opacidad 0.05 y radio 2 en el estilo).
    cardShadow: '#000000',
    // Badge "+N" sobre la media del feed: fondo y texto (Figma: negro 60% / #05101E al 80%).
    mediaScrim: 'rgba(0, 0, 0, 0.6)',
    onMedia: '#ffffff',
    // Fondo de pantalla al 80%: contador "1/3" de la galería y overlay de subida/error de la
    // miniatura de adjunto.
    screenOverlay: 'rgba(244, 249, 252, 0.8)',
    // Fondo detrás de modales y bottom sheets.
    modalBackdrop: 'rgba(0, 0, 0, 0.5)',
    // ThemedText type="linkPrimary".
    linkPrimary: '#3c87f7',
    // Relleno acento con texto `onButtonDark` (burbuja enviada del chat, segmento activo de
    // SegmentedControl). `accent` (3.5:1 claro / 2:1 oscuro) y `accentStrong` oscuro (3.5:1) no
    // llegan a AA con blanco para 14px: se usa el `accentStrong` claro en los dos modos (5.9:1).
    accentSolid: '#0c6e7f',
    // Texto de StatusPill "success" sobre `successSurface`: `success` da 2.2:1 en claro; mismo
    // verde que `eyebrow` (4.6:1) pero token propio — `eyebrow` es el rótulo de sección.
    successText: '#1b7c16',
    // Overlay animado del splash (animated-icon.tsx): igual al backgroundColor de
    // expo-splash-screen en app.json — si cambia uno, cambiar el otro.
    splashBackground: '#208AEF',
    // Logos de redes (Ver/Crear Publicación, Figma 2043:2042): color de marca, igual en los dos modos.
    // X y TikTok van con textPrimary; Sitio web con accent.
    brandLinkedin: '#0077b5',
    brandYoutube: '#ff0000',
    brandInstagram: '#e1306c',
    brandFacebook: '#1877f2',
    // QR de contacto (Mi QR): oscuro sobre blanco en los dos modos — invertido (claro sobre
    // oscuro) no lo leen todos los escáneres.
    qrBackground: '#ffffff',
    qrForeground: '#0c1d32',
    ...WelcomeColors,
  },
  dark: {
    text: '#ffffff',
    background: '#000000',
    backgroundElement: '#212225',
    backgroundSelected: '#2E3135',
    textSecondary: '#B0B4BA',
    error: '#fa7f76',
    // Registration/onboarding ("BizAINet" fintech) palette — pixel-matched to the Figma design.
    screenBackground: '#011523',
    card: '#0c1d32',
    cardElevated: '#16324f',
    accent: '#5bc6d8',
    accentStrong: '#1d96ac',
    textMuted: '#7f9bb5',
    success: '#57e247',
    successStrong: '#2abb22',
    warning: '#e9a83b',
    border: 'rgba(91, 198, 216, 0.18)',
    // Perfil (Figma "Ver/Editar Perfil", modo oscuro)
    textPrimary: '#d1e5f9',
    surface: '#16324f',
    surfaceBorder: '#27496d',
    surfaceInset: '#0c1d32',
    navBackground: 'rgba(8, 29, 43, 0.95)',
    eyebrow: '#5ed356',
    successSurface: 'rgba(42, 187, 34, 0.15)',
    successBorder: 'rgba(42, 187, 34, 0.3)',
    buttonDark: '#15406a',
    onButtonDark: '#ffffff',
    accentSoft: 'rgba(91, 198, 216, 0.15)',
    accentText: '#5bc6d8',
    // Mis Empresas (Figma "Mis Empresas - Listado Corporativo", modo oscuro)
    offerSoft: 'rgba(29, 150, 172, 0.1)',
    offerIconSoft: 'rgba(29, 150, 172, 0.2)',
    seekSoft: 'rgba(42, 187, 34, 0.1)',
    seekIconSoft: 'rgba(42, 187, 34, 0.2)',
    // ponytail: no hay frame dark en el brief (2006:5874 / 2046:292 no se pudieron leer) —
    // derivados del mismo hue ambar/rojo sobre fondo oscuro en vez de pixel-matched. Ajustar
    // si aparece el screenshot real.
    warningAccent: '#e9a83b',
    warningText: '#f5c767',
    warningSoft: 'rgba(233, 168, 59, 0.18)',
    warningBorder: 'rgba(233, 168, 59, 0.35)',
    warningSurface: 'rgba(233, 168, 59, 0.12)',
    errorSoft: 'rgba(249, 112, 102, 0.12)',
    errorBorder: 'rgba(249, 112, 102, 0.35)',
    like: '#fa7f76',
    feedCard: '#0d2130',
    textBody: '#afc3d6',
    cardShadow: '#000000',
    mediaScrim: 'rgba(5, 16, 30, 0.8)',
    onMedia: '#ffffff',
    screenOverlay: 'rgba(1, 21, 35, 0.8)',
    modalBackdrop: 'rgba(0, 0, 0, 0.5)',
    linkPrimary: '#3c87f7',
    accentSolid: '#0c6e7f',
    // = `success` (8.7:1 sobre successSurface): en oscuro no cambia nada.
    successText: '#57e247',
    splashBackground: '#208AEF',
    brandLinkedin: '#0077b5',
    brandYoutube: '#ff0000',
    brandInstagram: '#e1306c',
    brandFacebook: '#1877f2',
    qrBackground: '#ffffff',
    qrForeground: '#0c1d32',
    ...WelcomeColors,
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

type Palette = Record<ThemeColor, string>;

/** Tokens del artifact "Paletas para partners" que cambian de una paleta a otra, en sólido
 * (la opacidad la pone `partner()`). Los del artifact que son iguales en las 8 paletas
 * (onButtonDark, success, successText, warning, error) no se repiten: vienen de Club. */
type PartnerTokens = Pick<
  Palette,
  | 'screenBackground' | 'surface' | 'feedCard' | 'card' | 'cardElevated' | 'surfaceInset' | 'surfaceBorder'
  | 'navBackground' | 'textPrimary' | 'textBody' | 'textMuted' | 'eyebrow'
  | 'accent' | 'accentStrong' | 'accentSolid' | 'accentText' | 'buttonDark'
>;

function rgba(hex: string, alpha: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/**
 * Paleta de Partner = Club + sus tokens + los derivados de esos tokens, con la misma regla
 * que reproduce los valores de Club (aplicada a Club da exactamente `Colors`). Lo que no se toca
 * queda como en Club: estados (success*, warning*, error*, seek*, que van con `success`),
 * neutros blanco/negro, grises del template de Expo, marcas, splash y toda la Bienvenida
 * (welcome*), que siempre es la del Club.
 */
function partner(light: PartnerTokens, dark: PartnerTokens): Record<'light' | 'dark', Palette> {
  const mode = (club: Palette, t: PartnerTokens): Palette => ({
    ...club,
    ...t,
    navBackground: rgba(t.navBackground, 0.95),
    accentSoft: rgba(t.accent, 0.15),
    border: rgba(t.accent, 0.18),
    offerSoft: rgba(t.accentStrong, 0.1),
    offerIconSoft: rgba(t.accentStrong, 0.2),
    screenOverlay: rgba(t.screenBackground, 0.8),
    // ponytail: `mediaScrim` oscuro (#05101e al 80%, badge "+N" sobre fotos) queda navy en todas
    // las paletas — no sale de ningún token; derivarlo si en "vino"/"uva" se nota.
    qrForeground: light.textPrimary,
  });
  return { light: mode(Colors.light, light), dark: mode(Colors.dark, dark) };
}

/** Paletas por Partner (artifact "Paletas para partners"). `club` es la de siempre. Se elige con
 * `PaletteContext` (ver use-theme.ts). */
export const Palettes = {
  club: Colors,
  // Océano: Azul rey + Esmeralda
  oceano: partner(
    {
      screenBackground: '#f4f9fc', surface: '#ffffff', feedCard: '#ffffff', card: '#eef6fb',
      cardElevated: '#e3eef6', surfaceInset: '#f4f7fa', surfaceBorder: '#e2e8f0', navBackground: '#ffffff',
      textPrimary: '#101c32', textBody: '#3f5679', textMuted: '#566d88', eyebrow: '#007a52',
      accent: '#4981ee', accentStrong: '#325eb2', accentSolid: '#325eb2', accentText: '#325eb2', buttonDark: '#101c32',
    },
    {
      screenBackground: '#031424', surface: '#1c3150', feedCard: '#102031', card: '#101c32',
      cardElevated: '#1c3150', surfaceInset: '#101c32', surfaceBorder: '#2e476e', navBackground: '#0b1c2c',
      textPrimary: '#d4e4fa', textBody: '#b1c2d7', textMuted: '#839ab6', eyebrow: '#00d593',
      accent: '#85b6ff', accentStrong: '#4981ee', accentSolid: '#325eb2', accentText: '#85b6ff', buttonDark: '#203e6b',
    },
  ),
  // Bosque: Verde bosque + Azul cielo
  bosque: partner(
    {
      screenBackground: '#f5f9f8', surface: '#ffffff', feedCard: '#ffffff', card: '#eff6f4',
      cardElevated: '#e3efec', surfaceInset: '#f4f8f7', surfaceBorder: '#e0e9e9', navBackground: '#ffffff',
      textPrimary: '#012223', textBody: '#305f5f', textMuted: '#4e7370', eyebrow: '#006f9c',
      accent: '#3a9d57', accentStrong: '#26733d', accentSolid: '#26733d', accentText: '#26733d', buttonDark: '#012223',
    },
    {
      screenBackground: '#001815', surface: '#053839', feedCard: '#0b2422', card: '#012223',
      cardElevated: '#053839', surfaceInset: '#012223', surfaceBorder: '#165152', navBackground: '#07201d',
      textPrimary: '#cee9e7', textBody: '#adc6c5', textMuted: '#7ca09e', eyebrow: '#4bc2ff',
      accent: '#76cc7f', accentStrong: '#3a9d57', accentSolid: '#26733d', accentText: '#76cc7f', buttonDark: '#004849',
    },
  ),
  // Índigo: Índigo + Dorado
  indigo: partner(
    {
      screenBackground: '#f5f8fd', surface: '#ffffff', feedCard: '#ffffff', card: '#f0f5fb',
      cardElevated: '#e5edf7', surfaceInset: '#f5f7fa', surfaceBorder: '#e4e7f0', navBackground: '#ffffff',
      textPrimary: '#161a32', textBody: '#485479', textMuted: '#5d6a89', eyebrow: '#826100',
      accent: '#7575ec', accentStrong: '#5554b1', accentSolid: '#5554b1', accentText: '#5554b1', buttonDark: '#161a32',
    },
    {
      screenBackground: '#081325', surface: '#252e50', feedCard: '#151f32', card: '#161a32',
      cardElevated: '#252e50', surfaceInset: '#161a32', surfaceBorder: '#39446e', navBackground: '#101b2d',
      textPrimary: '#d8e2fa', textBody: '#b6c0d8', textMuted: '#8a97b7', eyebrow: '#e3ab00',
      accent: '#a1adff', accentStrong: '#7575ec', accentSolid: '#5554b1', accentText: '#a1adff', buttonDark: '#2e3a6c',
    },
  ),
  // Uva: Morado + Lima
  uva: partner(
    {
      screenBackground: '#f7f8fc', surface: '#ffffff', feedCard: '#ffffff', card: '#f3f4fa',
      cardElevated: '#eaebf4', surfaceInset: '#f7f6f9', surfaceBorder: '#e8e6ed', navBackground: '#ffffff',
      textPrimary: '#1f192b', textBody: '#58506d', textMuted: '#6a6780', eyebrow: '#507400',
      accent: '#9e68d5', accentStrong: '#744a9e', accentSolid: '#744a9e', accentText: '#744a9e', buttonDark: '#1f192b',
    },
    {
      screenBackground: '#121120', surface: '#332b46', feedCard: '#1e1d2c', card: '#1f192b',
      cardElevated: '#332b46', surfaceInset: '#1f192b', surfaceBorder: '#4a4161', navBackground: '#1a1928',
      textPrimary: '#e3dff3', textBody: '#c0bed0', textMuted: '#9794ad', eyebrow: '#90cb19',
      accent: '#c49eff', accentStrong: '#9e68d5', accentSolid: '#744a9e', accentText: '#c49eff', buttonDark: '#42375d',
    },
  ),
  // Vino: Vino + Turquesa
  vino: partner(
    {
      screenBackground: '#faf7f9', surface: '#ffffff', feedCard: '#ffffff', card: '#f7f3f6',
      cardElevated: '#f0eaee', surfaceInset: '#f8f6f7', surfaceBorder: '#ebe5e8', navBackground: '#ffffff',
      textPrimary: '#26171d', textBody: '#654e58', textMuted: '#77646e', eyebrow: '#007676',
      accent: '#d55373', accentStrong: '#9e3a53', accentSolid: '#9e3a53', accentText: '#9e3a53', buttonDark: '#26171d',
    },
    {
      screenBackground: '#1a0f16', surface: '#3e2932', feedCard: '#261b22', card: '#26171d',
      cardElevated: '#3e2932', surfaceInset: '#26171d', surfaceBorder: '#583e49', navBackground: '#22171e',
      textPrimary: '#eddde4', textBody: '#cabcc3', textMuted: '#a5919b', eyebrow: '#00cfcf',
      accent: '#ff8ba9', accentStrong: '#d55373', accentSolid: '#9e3a53', accentText: '#ff8ba9', buttonDark: '#523441',
    },
  ),
  // Grafito: Grafito + Naranja
  grafito: partner(
    {
      screenBackground: '#f7f8f9', surface: '#ffffff', feedCard: '#ffffff', card: '#f2f5f6',
      cardElevated: '#e8edef', surfaceInset: '#f6f7f8', surfaceBorder: '#e5e7ea', navBackground: '#ffffff',
      textPrimary: '#171d24', textBody: '#4c5762', textMuted: '#626c74', eyebrow: '#9c4f00',
      accent: '#7b8896', accentStrong: '#59636e', accentSolid: '#59636e', accentText: '#59636e', buttonDark: '#171d24',
    },
    {
      screenBackground: '#0d1419', surface: '#28323b', feedCard: '#192025', card: '#171d24',
      cardElevated: '#28323b', surfaceInset: '#171d24', surfaceBorder: '#3c4954', navBackground: '#151c20',
      textPrimary: '#dce3ea', textBody: '#bac1c8', textMuted: '#909ba4', eyebrow: '#ff9748',
      accent: '#a8b6c4', accentStrong: '#7b8896', accentSolid: '#59636e', accentText: '#a8b6c4', buttonDark: '#31404e',
    },
  ),
  // Selva: Esmeralda + Morado
  selva: partner(
    {
      screenBackground: '#f5f9f7', surface: '#ffffff', feedCard: '#ffffff', card: '#f1f6f3',
      cardElevated: '#e6eeea', surfaceInset: '#f4f7f7', surfaceBorder: '#e1e9e7', navBackground: '#ffffff',
      textPrimary: '#07211e', textBody: '#385e57', textMuted: '#55726a', eyebrow: '#764bb3',
      accent: '#3e9a77', accentStrong: '#297156', accentSolid: '#297156', accentText: '#297156', buttonDark: '#07211e',
    },
    {
      screenBackground: '#051711', surface: '#123832', feedCard: '#10231e', card: '#07211e',
      cardElevated: '#123832', surfaceInset: '#07211e', surfaceBorder: '#235049', navBackground: '#0d1f19',
      textPrimary: '#d2e8e2', textBody: '#b1c6c0', textMuted: '#83a199', eyebrow: '#c3a0ff',
      accent: '#76c9a0', accentStrong: '#3e9a77', accentSolid: '#297156', accentText: '#76c9a0', buttonDark: '#0c4940',
    },
  ),
} satisfies Record<string, Record<'light' | 'dark', Palette>>;

export type PaletteId = keyof typeof Palettes;

// Las 8 paletas tienen que tener las mismas claves que Club, en claro y en oscuro.
if (__DEV__) {
  const keys = (o: object) => Object.keys(o).sort().join();
  for (const [id, { light, dark }] of Object.entries(Palettes)) {
    if (keys(light) !== keys(Colors.light) || keys(dark) !== keys(Colors.light)) {
      console.error(`Paleta "${id}": claves distintas a las de Club`);
    }
  }
}

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;

/**
 * `@expo-google-fonts/inter` empaqueta cada peso como su propia `fontFamily` estática
 * (`Inter_700Bold`, no "Inter" + `fontWeight: 700`) — a diferencia de una fuente variable,
 * Android no la sintetiza a partir de un solo archivo cuando ve un `fontWeight` suelto. Este
 * mapa centraliza peso→familia para que `ThemedText` lo resuelva una sola vez (ver
 * `interFontFamily`), en vez de que cada pantalla declare su propio `fontFamily` a mano.
 */
export const InterWeight: Record<string, string> = {
  '400': 'Inter_400Regular',
  normal: 'Inter_400Regular',
  '500': 'Inter_500Medium',
  '600': 'Inter_600SemiBold',
  '700': 'Inter_700Bold',
  bold: 'Inter_700Bold',
  '800': 'Inter_800ExtraBold',
};

/** Resuelve la `fontFamily` de Inter para un `fontWeight` dado (número o string). Sin peso o
 * peso no mapeado: cae a Medium, el peso "neutro" del resto de la escala (`default`/`small`). */
export function interFontFamily(weight?: TextStyle['fontWeight']): string {
  return InterWeight[String(weight ?? '500')] ?? InterWeight['500'];
}
