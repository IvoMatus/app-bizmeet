import { useAuth } from '@clerk/expo';
import * as SecureStore from 'expo-secure-store';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { Palettes, type PaletteId } from '@/constants/theme';
import { useAuthToken } from '@/hooks/use-auth-token';
import { PaletteContext } from '@/hooks/use-theme';

import { fetchCompanyContext, fetchMyCompanies, type CompanyContext, type MyCompany } from '@/utils/api';

type ActiveCompanyState = {
  /** Empresas del usuario (GET /companies/mine). `null` mientras carga. */
  companies: MyCompany[] | null;
  /** Empresa activa. `undefined` = cargando, `null` = el usuario no tiene empresas. */
  active: MyCompany | null | undefined;
  /** GET /companies/:id/context de la empresa activa — menú y permisos según tipo/plan/rol/derechos. */
  context: CompanyContext | null;
  /** `active.company.estado === 'PENDIENTE_PAGO'` — atajo para que el resto de la app no lea
   * ese campo a mano. No confundir con `context.contexto.bloqueada` (otra cosa). */
  pendingPayment: boolean;
  error: string | null;
  setActiveCompanyId: (id: string) => void;
  reload: () => void;
};

/** Última empresa activa de cada cuenta en este dispositivo: no pasa de una cuenta a otra. */
const storageKey = (userId: string) => `empresa-activa.${userId}`;

const ActiveCompanyContext = createContext<ActiveCompanyState | null>(null);

/**
 * Empresa activa compartida por toda la app (T2.5). Carga `GET /companies/mine` una sola vez,
 * deja elegir cuál queda activa (por defecto la última que usó esta cuenta en el dispositivo o, si
 * no hay o ya no es miembro, la primera membership) y vuelve a pedir
 * `GET /companies/:id/context` cada vez que cambia, para que el resto de la app recalcule menú
 * y permisos (tipo, plan, rol, derechos) a partir de esa empresa.
 */
export function ActiveCompanyProvider({ children }: { children: ReactNode }) {
  const getToken = useAuthToken();
  // Este provider vive en la raíz, arriba de (auth): monta antes del login. Sin sesión no se
  // pide nada (antes cargaba una vez al montar, sin token → quedaba "No se pudo obtener la
  // sesión." para siempre tras registrarse o loguearse) y se vuelve a pedir al cambiar de cuenta.
  const { userId } = useAuth();
  // De qué cuenta son las empresas cargadas: al cambiar de cuenta no se exponen las de la anterior.
  const [loaded, setLoaded] = useState<{ userId: string; companies: MyCompany[] } | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  // Cuenta para la que vale `activeId`. null = todavía no cargó ninguna: lo que haya lo eligió un
  // push que abrió la app en frío, y se respeta.
  const activeOwner = useRef<string | null>(null);
  const [context, setContext] = useState<CompanyContext | null>(null);
  // Para qué empresa vale `context` — si no coincide con `activeId` todavía no llegó la
  // respuesta nueva; evita exponer el contexto de la empresa anterior mientras carga la nueva,
  // sin necesitar un setContext(null) síncrono dentro del efecto (lint react-hooks/set-state-in-effect).
  const [contextCompanyId, setContextCompanyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // `reload` también vuelve a pedir el contexto aunque la empresa activa no cambie (p.ej. tras
  // consumir un cupo de conversación, para que `derechos` refleje el saldo nuevo).
  const [contextTick, setContextTick] = useState(0);

  const load = useCallback(() => {
    if (!userId) return;
    getToken()
      .then((token) => {
        if (!token) throw new Error('No se pudo obtener la sesión.');
        // Si falla la lectura, se sigue como si no hubiera nada guardado.
        return Promise.all([fetchMyCompanies(token), SecureStore.getItemAsync(storageKey(userId)).catch(() => null)]);
      })
      .then(([mine, saved]) => {
        const sameOwner = activeOwner.current === null || activeOwner.current === userId;
        activeOwner.current = userId;
        const isMine = (id: string | null) => mine.some((m) => m.company.id === id);
        setLoaded({ userId, companies: mine });
        setError(null);
        setActiveId((current) => (sameOwner && isMine(current) ? current : isMine(saved) ? saved : mine[0]?.company.id ?? null));
      })
      .catch((e: Error) => setError(e.message));
  }, [getToken, userId]);

  useEffect(load, [load]);

  const companies = loaded && loaded.userId === userId ? loaded.companies : null;

  // Recalcula menú/permisos (contexto) cada vez que cambia la empresa activa.
  useEffect(() => {
    if (!activeId) return;
    getToken()
      .then((token) => {
        if (!token) throw new Error('No se pudo obtener la sesión.');
        return fetchCompanyContext(activeId, token);
      })
      .then((next) => {
        setContext(next);
        setContextCompanyId(activeId);
      })
      .catch((e: Error) => setError(e.message));
  }, [activeId, getToken, contextTick]);

  const active = companies === null ? undefined : companies.find((m) => m.company.id === activeId) ?? null;
  // Mientras llega el context de la nueva empresa activa, no exponer el de la anterior.
  const safeContext = contextCompanyId === activeId ? context : null;

  // Se guarda acá y no en `setActiveCompanyId`: así solo quedan empresas de las que es miembro.
  const validId = active?.company.id;
  useEffect(() => {
    if (userId && validId) SecureStore.setItemAsync(storageKey(userId), validId).catch(() => {});
  }, [userId, validId]);

  const pendingPayment = active?.company.estado === 'PENDIENTE_PAGO';

  // Paleta de la empresa activa: sale de /companies/mine (no del context), así cambia en el mismo
  // render que la empresa activa. Sin sesión/empresa, API vieja o id desconocido → Club.
  const paleta = active?.paleta && Object.hasOwn(Palettes, active.paleta) ? (active.paleta as PaletteId) : 'club';

  const reload = useCallback(() => {
    setContextTick((t) => t + 1);
    load();
  }, [load]);

  // Al volver a primer plano, recargar empresas y contexto: el Partner pudo cambiar la paleta o la
  // red mientras la app estaba en segundo plano. Solo si de verdad pasó por 'background': al
  // arrancar ya carga `useEffect(load)` y el aviso de iOS (solo 'inactive') no cuenta.
  useEffect(() => {
    if (!userId) return;
    let wentBackground = false;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') wentBackground = true;
      else if (state === 'active' && wentBackground) {
        wentBackground = false;
        reload();
      }
    });
    return () => sub.remove();
  }, [userId, reload]);

  return (
    <ActiveCompanyContext.Provider
      value={{ companies, active, context: safeContext, pendingPayment, error, setActiveCompanyId: setActiveId, reload }}>
      <PaletteContext.Provider value={paleta}>{children}</PaletteContext.Provider>
    </ActiveCompanyContext.Provider>
  );
}

export function useActiveCompany() {
  const ctx = useContext(ActiveCompanyContext);
  if (!ctx) throw new Error('useActiveCompany debe usarse dentro de <ActiveCompanyProvider>.');
  return ctx;
}
