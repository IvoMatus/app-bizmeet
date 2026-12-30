import { reportAuthOutcome } from '@/hooks/use-auth-token';
import { bootLog, bootTimer } from '@/utils/boot-log';
import type { GalleryPhoto } from '@/utils/company-api';
import { likesClock, saveLikes, type PostLike } from '@/utils/post-likes';

const API_URL = process.env.EXPO_PUBLIC_API_URL;

// Intercepta cada fetch de la app para que `useAuthToken` sepa si el backend aceptó el token,
// sin que los ~18 call-sites tengan que reportarlo a mano. Guard contra Fast Refresh: sin él,
// cada recarga en caliente de este módulo envolvería `fetch` de nuevo sobre el wrapper anterior.
const g = globalThis as typeof globalThis & { __bizmeetFetchPatched?: boolean };
if (!g.__bizmeetFetchPatched) {
  g.__bizmeetFetchPatched = true;
  const originalFetch: typeof globalThis.fetch = globalThis.fetch;
  globalThis.fetch = (async (...args: Parameters<typeof globalThis.fetch>) => {
    const target = typeof args[0] === 'string' ? args[0] : args[0] instanceof URL ? args[0].href : args[0].url;
    const traced = __DEV__ && !!API_URL && target.startsWith(API_URL);
    const label = traced ? `${args[1]?.method ?? (args[0] instanceof Request ? args[0].method : 'GET')} ${target.slice(API_URL!.length)}` : '';
    const elapsed = bootTimer();
    if (traced) bootLog(`→ ${label}`);
    const response = await originalFetch(...args);
    if (traced) bootLog(`← ${label} ${response.status} ${elapsed()}`);
    // Solo nos interesa si NUESTRA API rechazó el token — el patch es sobre `global.fetch`
    // completo, así que también pasan por acá la telemetría de Clerk, Spaces, etc. Sin este
    // filtro, un 4xx/5xx de cualquier otro dominio (p.ej. clerk-telemetry.com, que no afecta
    // la sesión) se contaba como rechazo de auth real y disparaba sign-out sin relación con
    // el token.
    const url = typeof args[0] === 'string' ? args[0] : args[0] instanceof URL ? args[0].href : args[0].url;
    const isOurApi = !!API_URL && url.startsWith(API_URL);
    if (isOurApi) {
      reportAuthOutcome(response.status);
    }
    // ponytail: diagnóstico temporal — loguea el body real de cualquier respuesta no-ok, O un
    // 2xx con body vacío (el caso que de verdad hace explotar `response.json()` en el camino
    // feliz, que el chequeo `!response.ok` de arriba no cubre) — sin consumir el stream que usa
    // el código real (clona antes de leer). Sacar una vez confirmada la causa del "JSON Parse
    // error"; no corre en release (`__DEV__` es `false`).
    if (__DEV__ && isOurApi) {
      response
        .clone()
        .text()
        .then((text: string) => {
          if (!response.ok) {
            console.warn('[api][diag] respuesta no-ok', url, response.status, JSON.stringify(text));
          } else if (text.length === 0 && response.status !== 204) {
            // 204 No Content es vacío por definición (p.ej. POST /conversations/:id/read).
            console.warn('[api][diag] respuesta 2xx con body VACÍO — acá es donde explota response.json()', url, response.status);
          }
        })
        .catch((e: unknown) => console.warn('[api][diag] no se pudo clonar/leer el body', url, response.status, e));
    }
    return response;
  }) as typeof globalThis.fetch;
}

// Guard compartido: confirmado en emulador que GET /companies/mine puede devolver 200 con body
// vacío, y `response.json()` revienta ("Unexpected end of input") en el camino feliz de
// cualquiera de los ~15 call-sites de este archivo que hacen `return response.json()` sin medir
// el body primero. Un solo patch sobre `Response.prototype.json` cubre a todos sin tocarlos uno
// por uno: 2xx/204 con body vacío → `null` en vez de tirar. NO va detrás de `__DEV__` — es el
// fix real (backend-dev lo está arreglando del lado API, esto es la red de contención del lado
// app mientras tanto, y para cualquier otro endpoint que haga lo mismo).
const gj = globalThis as typeof globalThis & { __bizmeetJsonPatched?: boolean };
if (!gj.__bizmeetJsonPatched) {
  gj.__bizmeetJsonPatched = true;
  const originalJson = Response.prototype.json;
  Response.prototype.json = function (this: Response, ...args: Parameters<typeof originalJson>) {
    return this.clone()
      .text()
      .then((text: string) => {
        if (text.length === 0) {
          if (__DEV__) console.warn('[api][diag] body vacío, devolviendo null en vez de reventar', this.url, this.status);
          return null;
        }
        return originalJson.apply(this, args);
      });
  };
}

/** Consentimiento expreso del aviso de privacidad. POST /users lo exige (400 si falta). */
export type AvisoPrivacidad = {
  /** Versión del texto aceptado (no vacía). */
  version: string;
  /** ISO 8601. */
  aceptadoEn: string;
};

export type CreateUserProfileInput = {
  clerkUserId: string;
  nombre: string;
  apellidoPaterno: string;
  apellidoMaterno?: string;
  fechaNacimiento: string;
  pais: string;
  estado: string;
  comuna: string;
  phoneNumber: string;
  idiomas: string[];
  curp: string;
  avisoPrivacidad: AvisoPrivacidad;
};

/** Identificación oficial del perfil (revisión manual). `url` es una ruta de la API, no una URL
 * firmada: la imagen está cifrada y se pide con Bearer (ver `identityDocumentSource`). */
export type DocumentoIdentidad = {
  url: string;
  estado: 'PENDIENTE_REVISION' | 'APROBADO' | 'RECHAZADO';
  /** ISO 8601. */
  subidoEn: string;
};

/** Vista Perfil que devuelve GET /users/:clerkUserId (mismo shape que la respuesta del PATCH). */
export type UserProfileView = {
  nombre: string;
  apellidoPaterno: string;
  apellidoMaterno?: string;
  fotoPerfilUrl: string | null;
  celular: string;
  pais: string;
  estado: string;
  comuna: string;
  idiomas: string[];
  /** Solo lectura: el backend la ignora si se manda en el PATCH. */
  curp: string;
  /** Solo lectura, ISO 8601: la edad la calcula la app (ver `profile-data.ts`). */
  fechaNacimiento: string;
  /** No tipado como union estricta: el backend puede sumar valores sin avisar al front. */
  experiencia: string;
  /** No viene si todavía no la subió. */
  documentoIdentidad?: DocumentoIdentidad;
};

// GET /users/:id en vuelo, compartido: en frío lo piden a la vez AuthGuard (¿existe el perfil?)
// y ProfileAvatarProvider (la foto), y el effect de AuthGuard puede volver a correr mientras
// espera el token — cada corrida sumaba otra request igual (se vieron 4). Una sola request; no
// es un cache: se suelta al resolverse, así Perfil/Editar siguen trayendo datos frescos.
const userProfileInFlight = new Map<string, Promise<Response>>();
function getUserProfileResponse(clerkUserId: string, token: string): Promise<Response> {
  let request = userProfileInFlight.get(clerkUserId);
  if (!request) {
    request = fetch(`${API_URL}/users/${clerkUserId}`, {
      headers: { Authorization: `Bearer ${token}` },
    }).finally(() => userProfileInFlight.delete(clerkUserId));
    userProfileInFlight.set(clerkUserId, request);
  }
  // clone: cada llamador lee su propio body.
  return request.then((response) => response.clone());
}

/** Trae el perfil del usuario logueado desde api-bizmeet. */
export async function fetchUserProfile(clerkUserId: string, token: string): Promise<UserProfileView> {
  const response = await getUserProfileResponse(clerkUserId, token);
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? `No se pudo cargar el perfil (${response.status}).`);
  }
  return response.json();
}

/** ¿La cuenta de Clerk ya tiene perfil de BizMeet? GET /users/:id responde 404 si no (p. ej. alta
 * con Google, o un registro cuyo POST /users falló). Otros errores se propagan. */
export async function hasUserProfile(clerkUserId: string, token: string): Promise<boolean> {
  const response = await getUserProfileResponse(clerkUserId, token);
  if (response.status === 404) return false;
  if (!response.ok) throw new Error(`No se pudo verificar el perfil (${response.status}).`);
  return true;
}

/** Todo opcional: mandar solo los campos que cambiaron. El celular viaja como `phoneNumber` acá
 * pero vuelve como `celular` en la respuesta (mismo shape que `UserProfileView`). `curp` y
 * `fechaNacimiento` no se pueden editar — no están en este tipo a propósito. `null` o `""` en
 * cualquier campo da 400, salvo `apellidoMaterno` que sí acepta `""`. */
export type UpdateUserProfileInput = Partial<{
  nombre: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  pais: string;
  estado: string;
  comuna: string;
  phoneNumber: string;
  idiomas: string[];
}>;

/** PATCH /users/:clerkUserId. 403 si no es el perfil propio, 404 si no existe. */
export async function updateUserProfile(
  clerkUserId: string,
  patch: UpdateUserProfileInput,
  token: string,
): Promise<UserProfileView> {
  const response = await fetch(`${API_URL}/users/${clerkUserId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(patch),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? `No se pudo guardar el perfil (${response.status}).`);
  }
  return response.json();
}

/** PATCH /users/:clerkUserId/push-token: Expo push token del dispositivo (push de mensajes nuevos).
 * 404 si el perfil todavía no existe. */
export async function registerPushToken(clerkUserId: string, pushToken: string, token: string): Promise<void> {
  const response = await fetch(`${API_URL}/users/${clerkUserId}/push-token`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ pushToken }),
  });
  if (!response.ok) throw new Error(`No se pudo registrar el token de notificaciones (${response.status}).`);
}

/** DELETE /users/:clerkUserId/push-token (sign-out): quita el token de ESTE dispositivo. 204,
 * idempotente — si el guardado ya es otro, no lo toca. */
export async function unregisterPushToken(clerkUserId: string, pushToken: string, token: string): Promise<void> {
  const response = await fetch(`${API_URL}/users/${clerkUserId}/push-token`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ pushToken }),
  });
  if (!response.ok) throw new Error(`No se pudo quitar el token de notificaciones (${response.status}).`);
}

/** Creates the BizMeet user profile in api-bizmeet, linked by Clerk's user id. */
export async function createUserProfile(input: CreateUserProfileInput, token: string): Promise<void> {
  const response = await fetch(`${API_URL}/users`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? `No se pudo guardar el perfil (${response.status}).`);
  }
}

export type CreateCompanyInput = {
  name: string;
  rfc: string;
  /** Código del catálogo de rubros (`fetchRubros`). */
  industry: RubroCodigo;
  /** RN-PAR-01: desde la app solo se crean Clientes; Club y Partners los crea el Club en el backoffice (la API rechaza otro tipo con 400). */
  tipo: 'CLIENTE';
  formaJuridica: 'JURIDICA' | 'NATURAL';
  /** v4: solo planes pagados al crear — "Red Privada" llega por invitación de un Partner. */
  plan: 'EMPRENDIMIENTO' | 'EMPRESA' | 'PREMIUM';
};

/** Creates a company in api-bizmeet. The creator (from `token`) is set as its Administrador. */
export async function createCompany(input: CreateCompanyInput, token: string): Promise<{ id: string }> {
  const response = await fetch(`${API_URL}/companies`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    // ValidationPipe responde `message` como string[]; el 409 (RFC duplicado), como string. `status` y
    // `messages` van en el error para que Crear Empresa muestre los del RFC en el campo.
    const messages: string[] = [body?.message ?? `No se pudo crear la empresa (${response.status}).`].flat();
    throw Object.assign(new Error(messages.join(' ')), { status: response.status, messages });
  }
  return response.json();
}

/** Tipos de documento KYB que acepta POST /companies/:id/documents. */
export type CompanyDocumentType =
  | 'RFC'
  | 'ACTA_CONSTITUTIVA'
  | 'CONSTANCIA_SITUACION_FISCAL_EMPRESA'
  | 'PODER_REPRESENTANTE_LEGAL'
  | 'IDENTIFICACION_REPRESENTANTE';

/** POST /companies/:id/documents (multipart `file` + `tipo`): JPG, PNG o PDF de hasta 10 MB. Solo
 * quien puede subir documentos de la empresa (hoy, ADMINISTRADOR; quien la crea lo es). Mismo
 * mecanismo que `uploadProfilePhoto` (File.upload de expo-file-system, sin fetch/Blob). */
export async function uploadCompanyDocument(
  companyId: string,
  tipo: CompanyDocumentType,
  file: { uri: string; mimeType: string },
  token: string,
): Promise<void> {
  const { File, UploadType } = await import('expo-file-system');
  const { status, body } = await new File(file.uri).upload(`${API_URL}/companies/${companyId}/documents`, {
    httpMethod: 'POST',
    uploadType: UploadType.MULTIPART,
    fieldName: 'file',
    mimeType: file.mimeType,
    parameters: { tipo },
    headers: { Authorization: `Bearer ${token}` },
  });
  if (status < 200 || status >= 300) {
    let message: string | undefined;
    try {
      message = JSON.parse(body)?.message;
    } catch {
      // body no-JSON: se usa el mensaje genérico
    }
    throw new Error(message ?? `No se pudo subir el documento (${status}).`);
  }
}

/** Código de plan que puede tener una empresa (confirmado con backend-dev: `plan` viaja como
 * string plano, no como objeto — `PERFIL_BASICO` no aplica, eso es "sin empresa"). */
export type CompanyPlanCode = 'RED_PRIVADA' | 'EMPRENDIMIENTO' | 'EMPRESA' | 'PREMIUM';

/** Empresa tal como la devuelve api-bizmeet (GET /companies/mine). */
export type CompanyView = {
  id: string;
  name: string;
  rfc: string;
  industry: RubroRef;
  tipo: 'CLUB' | 'CLIENTE' | 'PARTNER';
  formaJuridica: 'JURIDICA' | 'NATURAL' | null;
  plan: CompanyPlanCode;
  verified: boolean;
  /** URL firmada (vence a los 15 min); null si no subió logo. */
  logoUrl: string | null;
  estado: 'ACTIVA' | 'PENDIENTE_PAGO' | 'BLOQUEADA';
  /** Todas las redes siempre presentes; null = no cargada. */
  socialMedia: SocialMedia;
};

/** Mismo orden y claves que `REDES_SOCIALES` de api-bizmeet (company/domain/redes-sociales.ts). */
export const SOCIAL_MEDIA_KEYS = ['linkedin', 'instagram', 'facebook', 'x', 'tiktok', 'youtube', 'website'] as const;
export type SocialMediaKey = (typeof SOCIAL_MEDIA_KEYS)[number];
export type SocialMedia = Record<SocialMediaKey, string | null>;

/** Límites de `ImpactMetricDto` (post.entity.ts) — el form los aplica igual que la API. */
export const IMPACT_METRICS_MAX = 4;
export const IMPACT_LABEL_MAX = 40;
export const IMPACT_VALUE_MAX = 20;
export const IMPACT_CAPTION_MAX = 60;
export type ImpactMetric = { label: string; value: string; caption: string | null };

export type MyCompany = {
  company: CompanyView;
  rol: 'ADMINISTRADOR' | 'INVITADO';
  /** Cargo del usuario en esta empresa; null si no tiene. Opcional: la API vieja no lo manda. */
  cargo?: Cargo | null;
  /** Paleta ya resuelta por la API (la del Partner o 'club'). `string` y opcional a propósito:
   * la API vieja no la manda y un id desconocido cae a Club (ver ActiveCompanyProvider). */
  paleta?: string;
};

export type CompanyDocument = { tipo: string };

/** Vista pública de una empresa (GET /companies con plan, y GET /companies/:id para no miembros con plan). */
export type CompanyPublicView = {
  id: string;
  name: string;
  industry: RubroRef;
  tipo: 'CLUB' | 'CLIENTE' | 'PARTNER';
  verified: boolean;
  logoUrl: string | null;
  queHacemos: string | null;
  ofrecemos: ProductoRef[];
  buscamos: ProductoRef[];
  galeria: GalleryPhoto[];
};

/** GET /companies/:id para quien NO es miembro: solo campos públicos (el plan de otras empresas no se ve). */
export type CompanyDetailPublica = CompanyPublicView & { esMiembro: false };

/** GET /companies/:id para un no miembro con perfil básico (sin empresa activa o PENDIENTE_PAGO). */
export type CompanyDetailSoloNombre = { id: string; name: string; esMiembro: false };

/** Empresa del directorio en perfil básico (`vista: 'SOLO_NOMBRES'`). */
export type DirectoryName = { id: string; name: string };

type Paginated<T> = { items: T[]; totalItems: number; totalPages: number; page: number };

/** GET /companies: el perfil básico solo ve nombres. Decidir por `vista`, no por el plan del contexto. */
export type DirectoryPage =
  | ({ vista: 'COMPLETA' } & Paginated<CompanyPublicView>)
  | ({ vista: 'SOLO_NOMBRES' } & Paginated<DirectoryName>);

export type DirectoryParams = {
  /** Empresa activa: define el alcance. Sin ella, el directorio de perfil básico. */
  companyId?: string;
  page?: number;
  /** Máximo 50 (API). */
  limit?: number;
  /** Búsqueda por nombre (sin distinguir mayúsculas ni acentos). Vacío no se manda. */
  q?: string;
  tipo?: CompanyPublicView['tipo'];
  verified?: boolean;
};

/** GET /companies — directorio paginado y ordenado por nombre (pestaña Red). */
export async function fetchCompanies(params: DirectoryParams, token: string): Promise<DirectoryPage> {
  const qs = new URLSearchParams({ page: String(params.page ?? 1), limit: String(params.limit ?? 20) });
  if (params.companyId) qs.set('companyId', params.companyId);
  if (params.q?.trim()) qs.set('q', params.q.trim());
  if (params.tipo) qs.set('tipo', params.tipo);
  if (params.verified !== undefined) qs.set('verified', String(params.verified));
  const response = await fetch(`${API_URL}/companies?${qs}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? `No se pudo cargar el directorio (${response.status}).`);
  }
  return response.json();
}

/** Persona del equipo de una empresa ajena (GET /companies/:id/people). */
export type CompanyPerson = { userId: string; nombre: string | null; cargo: Cargo | null };

/** GET /companies/:id/people — equipo visible de la empresa. 403 para perfil básico: no pedirlo ahí. */
export async function fetchCompanyPeople(id: string, companyId: string, token: string): Promise<CompanyPerson[]> {
  const response = await fetch(`${API_URL}/companies/${id}/people?companyId=${companyId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? `No se pudo cargar el equipo (${response.status}).`);
  }
  return response.json();
}

/** GET /companies/:id para un miembro activo: datos fiscales, documentos y permisos. Para
 * precio/cupos del plan, cruzar `plan` contra el catálogo de `fetchPlans`. */
export type CompanyDetailMiembro = Omit<CompanyDetailPublica, 'esMiembro'> & {
  esMiembro: true;
  plan: CompanyPlanCode;
  rol: 'ADMINISTRADOR' | 'INVITADO';
  puedeCambiarPlan: boolean;
  rfc: string;
  formaJuridica: 'JURIDICA' | 'NATURAL' | null;
  estado: 'ACTIVA' | 'PENDIENTE_PAGO' | 'BLOQUEADA';
  documentos: CompanyDocument[];
};

/** Empresa tal como la devuelve api-bizmeet (GET /companies/:id), discriminada por `esMiembro`
 * (y, entre no miembros, por si trae la vista pública: `'industry' in company`). */
export type CompanyDetail = CompanyDetailPublica | CompanyDetailSoloNombre | CompanyDetailMiembro;

/** Catálogo de un plan pagado (GET /plans, `billing.controller.ts`). Precio en USD; `cupos` son
 * los límites mensuales reales del motor de permisos (`plan-catalog.ts`). Solo trae los planes
 * contratables (`EMPRENDIMIENTO`/`EMPRESA`/`PREMIUM`) — `RED_PRIVADA`/`PERFIL_BASICO` no aparecen. */
export type PlanCatalogEntry = {
  code: 'EMPRENDIMIENTO' | 'EMPRESA' | 'PREMIUM';
  precioUsdMes: number;
  muroCompleto: boolean;
  directorioCompleto: boolean;
  comentar: boolean;
  recibirConversaciones: boolean;
  aparecerEnDirectorio: boolean;
  prioritarias: boolean;
  cupos: {
    publicacionesPorTipoMes: number;
    iniciarConversacionesMes: number;
    sugerenciasMes: number;
    contactos: number;
  };
};

/** GET /plans — catálogo de planes contratables, con precio y cupos reales (pantalla "Elegir plan"). */
export async function fetchPlans(token: string): Promise<PlanCatalogEntry[]> {
  const response = await fetch(`${API_URL}/plans`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? `No se pudo cargar el catálogo de planes (${response.status}).`);
  }
  return response.json();
}

/**
 * Trae el detalle de una empresa por id. `companyId` es SIEMPRE la empresa activa de quien mira
 * (define el alcance); sin ella la API responde como perfil básico. 404 = fuera de alcance,
 * bloqueada o inexistente.
 */
/** Mensaje del 404 de `fetchCompany`: la pantalla lo usa para no ofrecer "reintentar". */
export const COMPANY_NOT_AVAILABLE = 'Empresa no disponible.';

export async function fetchCompany(id: string, token: string, companyId: string | undefined): Promise<CompanyDetail> {
  const qs = companyId ? `?companyId=${companyId}` : '';
  const response = await fetch(`${API_URL}/companies/${id}${qs}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (response.status === 404) throw new Error(COMPANY_NOT_AVAILABLE);
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? `No se pudo cargar la empresa (${response.status}).`);
  }
  return response.json();
}

export type CompanyContext = {
  /** Estado real de la empresa (T2.3, campo nuevo a nivel raíz). `contexto.bloqueada` es otra
   * cosa (deriva de reglas de negocio existentes) — no asumir que son sinónimos; con
   * `SKIP_STRIPE=true` esto no cambia nada en dev, pero cuando Stripe esté activo
   * `estado: 'PENDIENTE_PAGO'` implica que `contexto.plan` (el vigente) es 'PERFIL_BASICO', o
   * 'RED_PRIVADA' si está en la red de un Partner, aunque el elegido (`company.plan`) sea otro. */
  estado: 'ACTIVA' | 'PENDIENTE_PAGO' | 'BLOQUEADA';
  contexto: { tipoEmpresa: CompanyView['tipo']; plan: CompanyPlanCode | 'PERFIL_BASICO'; rol: string; bloqueada: boolean };
  alcance: unknown;
  /** Período de los cupos mensuales ('YYYY-MM') con el que se calcularon `derechos`. */
  periodo: string;
  derechos: Record<string, { permitida: boolean; motivo?: string; saldo: number | null }>;
};

/** GET /companies/:id/context — incluye `estado` a nivel raíz (T2.3) y `contexto.bloqueada`
 * (campo aparte, no confundir: ver comentario de `CompanyContext`). */
export async function fetchCompanyContext(companyId: string, token: string): Promise<CompanyContext> {
  const response = await fetch(`${API_URL}/companies/${companyId}/context`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? `No se pudo cargar el contexto de la empresa (${response.status}).`);
  }
  return response.json();
}

/** Trae las empresas del usuario logueado, con su rol de membership en cada una. */
export async function fetchMyCompanies(token: string): Promise<MyCompany[]> {
  const response = await fetch(`${API_URL}/companies/mine`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? `No se pudieron cargar tus empresas (${response.status}).`);
  }
  // Body vacío (ver guard de Response.prototype.json más arriba) → sin empresas, no un error.
  return (await response.json()) ?? [];
}

/** Cobro de la empresa (una factura de Stripe), tal como lo devuelve GET /companies/:id/payments. */
export type CobroView = {
  stripeInvoiceId: string;
  concepto: string;
  montoCentavos: number;
  /** Código ISO de Stripe en minúsculas ("usd", "mxn"). */
  moneda: string;
  /** ISO. */
  fecha: string;
  estado: 'PAGADO' | 'FALLIDO';
  reciboUrl: string | null;
};

/** GET /companies/:companyId/payments — solo con VIEW_PAYMENTS (hoy, rol ADMINISTRADOR); 403 si no. */
export async function fetchCompanyPayments(companyId: string, token: string): Promise<CobroView[]> {
  const response = await fetch(`${API_URL}/companies/${companyId}/payments`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? `No se pudieron cargar los pagos (${response.status}).`);
  }
  return (await response.json()) ?? [];
}

// --- Publicaciones (T3.1/T3.2, módulo `post` de api-bizmeet) ---

export type TipoPublicacion = 'OFERTA' | 'REQUERIMIENTO' | 'CONOCIMIENTO';
export type SubtipoPublicacion = 'SERVICIO' | 'PRODUCTO' | 'TRABAJO';

/** `url` solo viene en `GET /posts/feed` y `GET /posts/:id` (firmada, vence a los 15 min — no
 * cachear el valor, volver a pedir el post/feed en vez de reusarla). `POST /posts` no la manda
 * ni la espera: ahí `adjuntos` va solo con `{ tipo, key }`.
 * Portada de un video: `posterKey` (una imagen subida por `POST /posts/media`) es opcional al crear
 * o editar, y sin portada se omite (null o '' dan 400). `posterUrl` viene firmada, igual que `url`. */
export type AdjuntoView = { tipo: 'IMAGEN' | 'VIDEO'; key: string; url?: string; posterKey?: string; posterUrl?: string };

/** `rubros` son códigos del catálogo de rubros (ver `fetchRubros`), no texto libre. */
export type RubroCodigo = string;

/** Shape real de `Post` (ver api-bizmeet/src/modules/post/domain/entities/post.entity.ts). */
export type PostView = {
  id: string;
  autorUserId: string;
  companyId: string;
  tipo: TipoPublicacion;
  subtipo: SubtipoPublicacion | null;
  rubros: RubroCodigo[];
  titulo: string;
  descripcion: string;
  adjuntos: AdjuntoView[];
  estado: 'PUBLICADA' | 'OCULTA' | 'ELIMINADA';
  createdAt: string;
  /** Persona que publicó ("Contactar"). `nombre`/`fotoUrl` null si no completó su perfil; `fotoUrl`
   * firmada (vence a los 15 min). */
  autor: { userId: string; nombre: string | null; fotoUrl: string | null };
  /** `GET /posts/feed` en vista COMPLETA ya trae esto embebido — evita el N+1 de pedir
   * `GET /companies/:id` por cada autor distinto del feed (ver `post-card.tsx`). */
  /** null si la empresa autora ya no existe (mostrar "Empresa no disponible"). */
  /** `logoUrl` firmada (vence a los 15 min); null si la empresa no subió logo. */
  empresa: { id: string; name: string; tipo: 'CLUB' | 'CLIENTE' | 'PARTNER'; verified: boolean; logoUrl: string | null } | null;
  /** Lo que eligió el autor (para un futuro editor); para renderizar usar `socialMedia`. */
  socialMediaKeys: SocialMediaKey[];
  /** `socialMediaKeys` ya resueltas con las URLs actuales de la empresa (la que ya no tiene se omite). */
  socialMedia: { key: SocialMediaKey; url: string }[];
  impactMetrics: ImpactMetric[];
  /** Opcional: una API anterior a los comentarios (T3.3) no lo manda. */
  comentariosCount?: number;
  /** Opcionales por lo mismo. Para mostrarlos usar `usePostLike`, no estos: quedan viejos con el
   * primer toque. `likedByMe` es de la persona, no de la empresa activa. */
  likesCount?: number;
  likedByMe?: boolean;
};

/** RN-PUB-06: lo único que ve el perfil básico de un requerimiento. */
export type PostSinDetalleView = {
  id: string;
  tipo: TipoPublicacion;
  subtipo: SubtipoPublicacion | null;
  titulo: string;
  rubros: RubroCodigo[];
  createdAt?: string;
};

export type FeedView =
  | { vista: 'COMPLETA'; items: PostView[]; nextCursor: string | null }
  | { vista: 'SIN_DETALLE'; items: PostSinDetalleView[]; nextCursor: string | null; cta: 'CREAR_EMPRESA' };

/** `deEmpresa`: solo las publicaciones de esa empresa (Publicaciones recientes de la ficha). */
export type FeedParams = { companyId?: string; rubro?: string; deEmpresa?: string; cursor?: string; limit?: number };

/** GET /posts/feed — único endpoint de publicaciones implementado hoy en api-bizmeet. */
export async function fetchPostsFeed(params: FeedParams, token: string): Promise<FeedView> {
  const qs = new URLSearchParams();
  if (params.companyId) qs.set('companyId', params.companyId);
  if (params.rubro) qs.set('rubro', params.rubro);
  if (params.deEmpresa) qs.set('deEmpresa', params.deEmpresa);
  if (params.cursor) qs.set('cursor', params.cursor);
  qs.set('limit', String(params.limit ?? 20));

  const since = likesClock();
  const response = await fetch(`${API_URL}/posts/feed?${qs}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? `No se pudo cargar el muro (${response.status}).`);
  }
  const feed: FeedView = await response.json();
  if (feed?.vista === 'COMPLETA') saveLikes(feed.items, since);
  return feed;
}

/** Mismo envoltorio que `FeedView`, para un solo post en vez de una lista (RN-PUB-07). */
export type PostDetailView =
  | { vista: 'COMPLETA'; post: PostView }
  | { vista: 'SIN_DETALLE'; post: PostSinDetalleView; cta: 'CREAR_EMPRESA' };

/**
 * GET /posts/:id — detalle de una publicación. RN-PUB-07: la API comparte el filtro de
 * `GET /posts/feed` — sin `companyId` (lector sin empresa activa) trata al lector como perfil
 * básico y devuelve `vista: 'SIN_DETALLE'` para cualquier publicación que no sea REQUERIMIENTO
 * (404 a propósito, no un bug). Mandar siempre la misma empresa activa que usa `fetchPostsFeed`.
 */
export async function fetchPost(id: string, token: string, companyId?: string): Promise<PostDetailView> {
  const qs = companyId ? `?companyId=${companyId}` : '';
  const since = likesClock();
  const response = await fetch(`${API_URL}/posts/${id}${qs}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? `No se pudo cargar la publicación (${response.status}).`);
  }
  const detail: PostDetailView = await response.json();
  if (detail?.vista === 'COMPLETA') saveLikes([detail.post], since);
  return detail;
}

export type CreatePostInput = {
  companyId: string;
  tipo: TipoPublicacion;
  subtipo?: SubtipoPublicacion;
  /** Códigos del catálogo de rubros (ver `fetchRubros`). v4: sin tope, pero no se repiten; cada
   * rubro consume su propio cupo (RN-PUB-01/DC-01) — "hasta 3 rubros" del plan v3 quedó obsoleto. */
  rubros: RubroCodigo[];
  titulo: string;
  descripcion: string;
  adjuntos?: AdjuntoView[];
  /** Solo redes con URL en `company.socialMedia` (si no, 400); sin duplicados, se respeta el orden. */
  socialMediaKeys?: SocialMediaKey[];
  impactMetrics?: { label: string; value: string; caption?: string }[];
};

/**
 * POST /posts — contrato confirmado por backend-dev. RN-PUB-01: el servidor valida y descuenta
 * el cupo (uno por rubro) en una sola operación. 201 con la publicación completa (mismo shape
 * que un ítem `vista: 'COMPLETA'` del feed). 400 datos inválidos (incl. `rubros` con código
 * inexistente o repetido), 403 empresa bloqueada o plan no la incluye, 409 sin cupo suficiente.
 */
export async function createPost(input: CreatePostInput, token: string): Promise<PostView> {
  const response = await fetch(`${API_URL}/posts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? `No se pudo crear la publicación (${response.status}).`);
  }
  return response.json();
}

/** Solo lo que cambió (lo que no se manda no cambia). Tipo, subtipo y rubros no son editables:
 * mandarlos da 400 (definen el cupo consumido). */
export type UpdatePostInput = { companyId: string } & Partial<
  Pick<CreatePostInput, 'titulo' | 'descripcion' | 'adjuntos' | 'socialMediaKeys' | 'impactMetrics'>
>;

/**
 * PATCH /posts/:id — contrato de backend-dev (RN-PUB-02). `companyId` = empresa activa, que tiene
 * que ser la autora. Mismas validaciones que POST /posts. `adjuntos` REEMPLAZA la lista completa
 * (las keys que se conservan + las nuevas de POST /posts/media; `[]` la vacía). No consume cupo.
 * 200 con la publicación completa. 400 validación o body sin campos editables; 403 empresa
 * bloqueada o no miembro activo; 404 no existe, no está PUBLICADA o no es de esa empresa.
 */
export async function updatePost(id: string, input: UpdatePostInput, token: string): Promise<PostView> {
  const response = await fetch(`${API_URL}/posts/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? `No se pudo guardar la publicación (${response.status}).`);
  }
  return response.json();
}

export type CupoDecision = { permitida: boolean; saldo: number; limite: number; motivo?: string };
export type PostQuotaView = { periodo: string; cupos: Record<TipoPublicacion, CupoDecision> };

/** GET /posts/quota?companyId= — contrato confirmado por backend-dev (RN-PUB-03). */
export async function fetchPostQuota(companyId: string, token: string): Promise<PostQuotaView> {
  const response = await fetch(`${API_URL}/posts/quota?companyId=${companyId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? `No se pudo cargar el saldo de publicaciones (${response.status}).`);
  }
  return response.json();
}

/** Rubro del catálogo oficial (13: AGR, MIN, … TUR). `descripcion` = qué incluye. */
export type Rubro = { codigo: RubroCodigo; nombre: string; descripcion: string };
/** Cómo viene el rubro (`industry`) en las vistas de empresa. */
export type RubroRef = Pick<Rubro, 'codigo' | 'nombre'>;

/** GET /catalogs/rubros — catálogo cerrado, sin "Otro". */
export async function fetchRubros(token: string): Promise<Rubro[]> {
  const response = await fetch(`${API_URL}/catalogs/rubros`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? `No se pudo cargar el catálogo de rubros (${response.status}).`);
  }
  return response.json();
}

/** Producto/servicio del diccionario oficial (~250). `id` tipo 'AGR-001'. */
export type Producto = { id: string; nombre: string; tipo: 'PRODUCTO' | 'SERVICIO' | 'AMBOS'; rubro: RubroCodigo };
/** Cómo vienen ofrecemos/buscamos en las vistas de empresa. */
export type ProductoRef = Pick<Producto, 'id' | 'nombre'>;

/** GET /catalogs/productos — diccionario para ¿Qué ofrecemos? / ¿Qué buscamos?. */
export async function fetchProductos(token: string): Promise<Producto[]> {
  const response = await fetch(`${API_URL}/catalogs/productos`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? `No se pudo cargar el catálogo de productos (${response.status}).`);
  }
  return response.json();
}

/** POST /posts/media — multipart (campo "file" + companyId); JPG/PNG/WebP ≤10MB, MP4/MOV ≤50MB. */
export async function uploadPostMedia(companyId: string, uri: string, mimeType: string, token: string): Promise<AdjuntoView> {
  // Mismo motivo que uploadProfilePhoto: fetch/Blob no es confiable sobre file:// en Expo 57+.
  const { File, UploadType } = await import('expo-file-system');
  const file = new File(uri);
  const { status, body } = await file.upload(`${API_URL}/posts/media`, {
    httpMethod: 'POST',
    uploadType: UploadType.MULTIPART,
    fieldName: 'file',
    mimeType,
    parameters: { companyId },
    headers: { Authorization: `Bearer ${token}` },
  });
  let parsed: (AdjuntoView & { url?: string; message?: string }) | null;
  try {
    parsed = JSON.parse(body);
  } catch {
    parsed = null;
  }
  if (status < 200 || status >= 300 || !parsed) {
    throw new Error(parsed?.message ?? `No se pudo subir el archivo (${status}).`);
  }
  return { tipo: parsed.tipo, key: parsed.key, url: parsed.url };
}

// --- Notificaciones (T2.5, módulo `notification` de api-bizmeet) ---

/** La API puede sumar tipos: un APK ya instalado los recibe igual (ver TYPE_ICON y actionFor). */
export type NotificationItemType = 'invitation' | 'payment' | 'team' | 'verification' | 'comment';
export type NotificationItemStatus = 'pending' | 'success' | 'error';

/** GET /notifications — item tal como lo devuelve el backend. `title`/`body` ya vienen armados
 * server-side; `actionLabel`/`actionRoute` NO existen ahí a propósito (el backend no se acopla
 * a la navegación del front) — se arman en `notifications-data.ts`. */
export type NotificationItemView = {
  id: string;
  type: NotificationItemType;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  status?: NotificationItemStatus;
  /** No viene en `verification` de un documento personal. En `comment`, la empresa que publicó. */
  companyId?: string;
  invitationId?: string;
  /** Solo `comment`. */
  postId?: string;
};

export type NotificationsPage = { items: NotificationItemView[]; nextCursor: string | null };

/** GET /notifications?cursor=&limit= — más nuevas primero; sin más páginas si `items.length < limit`. */
export async function fetchNotifications(token: string, params: { cursor?: string; limit?: number } = {}): Promise<NotificationsPage> {
  const limit = params.limit ?? 20;
  const qs = new URLSearchParams();
  if (params.cursor) qs.set('cursor', params.cursor);
  qs.set('limit', String(limit));

  const response = await fetch(`${API_URL}/notifications?${qs}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? `No se pudieron cargar las notificaciones (${response.status}).`);
  }
  const items: NotificationItemView[] = await response.json();
  return { items, nextCursor: items.length < limit ? null : (items[items.length - 1]?.id ?? null) };
}

/** GET /notifications/unread-count — badge de la campana. */
export async function fetchUnreadNotificationsCount(token: string): Promise<number> {
  const response = await fetch(`${API_URL}/notifications/unread-count`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? `No se pudo cargar el contador de notificaciones (${response.status}).`);
  }
  return ((await response.json()) as { unread: number }).unread;
}

/** POST /notifications/read — marca leídas `ids` (mongoIds, máx. 100) o todas si no se pasan.
 * Devuelve el badge actualizado. */
export async function markNotificationsRead(token: string, ids?: string[]): Promise<number> {
  const response = await fetch(`${API_URL}/notifications/read`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(ids ? { ids } : {}),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? `No se pudieron marcar las notificaciones (${response.status}).`);
  }
  return ((await response.json()) as { unread: number }).unread;
}

// --- Equipo e Invitaciones (T2.2, módulos `membership`/`invitation` de api-bizmeet) ---

/** Rol real de empresa. El backend NO tiene roles de negocio (Comercial/Operativo/etc.),
 * solo estos dos — ver `permission-engine.ts` en api-bizmeet. */
export type RolEmpresa = 'ADMINISTRADOR' | 'INVITADO';

/** Cargo de una persona en la empresa: nivel + área opcional del catálogo (GET /catalogs/cargos). */
export type Cargo = { nivel: { id: string; nombre: string }; area: { id: string; nombre: string } | null };
/** Lo que mandan invitar y editar cargo. "Sin cargo" = los dos null. */
export type CargoInput = { cargoNivel: string | null; cargoArea: string | null };

/** Texto a mostrar: "Gerente · Finanzas", o solo "Gerente" sin área; null sin cargo. */
export const cargoTexto = (cargo: Cargo | null | undefined): string | null =>
  cargo ? (cargo.area ? `${cargo.nivel.nombre} · ${cargo.area.nombre}` : cargo.nivel.nombre) : null;

/** GET /companies/:id/members. Ojo: no trae `email` — el backend no lo expone en esta vista. */
export type MiembroView = { userId: string; rol: RolEmpresa; nombre: string | null; cargo: Cargo | null };

export async function fetchCompanyMembers(companyId: string, token: string): Promise<MiembroView[]> {
  const response = await fetch(`${API_URL}/companies/${companyId}/members`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? `No se pudo cargar el equipo (${response.status}).`);
  }
  return response.json();
}

export async function updateCompanyMemberRole(
  companyId: string,
  userId: string,
  rol: RolEmpresa,
  token: string,
): Promise<void> {
  const response = await fetch(`${API_URL}/companies/${companyId}/members/${userId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ rol }),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? `No se pudo cambiar el rol (${response.status}).`);
  }
}

/** PATCH /companies/:id/members/:userId/cargo — la propia persona o un Administrador. Ids del
 * catálogo; los dos null lo borran. */
export async function updateCompanyMemberCargo(companyId: string, userId: string, cargo: CargoInput, token: string): Promise<void> {
  const response = await fetch(`${API_URL}/companies/${companyId}/members/${userId}/cargo`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(cargo),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? `No se pudo cambiar el cargo (${response.status}).`);
  }
}

/** Nivel o área del catálogo de cargos (`N03`, `A04`). `descripcion` = qué incluye. */
export type CargoOpcion = { id: string; nombre: string; descripcion: string; ejemplos: string[] };
export type CargosCatalog = { niveles: CargoOpcion[]; areas: CargoOpcion[] };

/** GET /catalogs/cargos — catálogo cerrado (7 niveles, 14 áreas), sin "Otro". */
export async function fetchCargos(token: string): Promise<CargosCatalog> {
  const response = await fetch(`${API_URL}/catalogs/cargos`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? `No se pudo cargar el catálogo de cargos (${response.status}).`);
  }
  return response.json();
}

export async function removeCompanyMember(companyId: string, userId: string, token: string): Promise<void> {
  const response = await fetch(`${API_URL}/companies/${companyId}/members/${userId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? `No se pudo quitar al colaborador (${response.status}).`);
  }
}

export type EstadoInvitacion = 'PENDIENTE' | 'ACEPTADA' | 'RECHAZADA' | 'CANCELADA';

/** GET /companies/:id/invitations — vigentes de la empresa (solo Administrador). */
export type CompanyInvitationView = {
  id: string;
  companyId: string;
  correo: string;
  rol: RolEmpresa;
  /** Cargo que tendrá al aceptar; null si no se asignó. */
  cargo: Cargo | null;
  invitadaPor: string;
  estado: EstadoInvitacion;
  /** null: no vence (admin de un Partner, primer admin del Club). */
  venceEn: string | null;
};

export async function fetchCompanyInvitations(companyId: string, token: string): Promise<CompanyInvitationView[]> {
  const response = await fetch(`${API_URL}/companies/${companyId}/invitations`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? `No se pudieron cargar las invitaciones (${response.status}).`);
  }
  return response.json();
}

/** POST /companies/:id/invitations — 409 si la empresa llegó al límite de contactos del plan. */
export async function inviteCompanyMember(
  companyId: string,
  correo: string,
  rol: RolEmpresa,
  cargo: CargoInput,
  token: string,
): Promise<void> {
  const response = await fetch(`${API_URL}/companies/${companyId}/invitations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    // Sin nivel no hay cargo: se omite (la API acepta omitido o null).
    body: JSON.stringify(cargo.cargoNivel ? { correo, rol, ...cargo } : { correo, rol }),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? `No se pudo enviar la invitación (${response.status}).`);
  }
  // La respuesta es la entidad cruda (cargo con ids, sin nombres): no se usa, la pantalla recarga la lista.
}

export async function cancelCompanyInvitation(companyId: string, invitationId: string, token: string): Promise<void> {
  const response = await fetch(`${API_URL}/companies/${companyId}/invitations/${invitationId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? `No se pudo cancelar la invitación (${response.status}).`);
  }
}

/** GET /invitations/mine — invitaciones recibidas por cualquiera de mis correos verificados. */
export type MyInvitationView = {
  id: string;
  companyId: string;
  companyName: string | null;
  rol: RolEmpresa;
  /** Cargo asignado por quien invita; null si no asignó. */
  cargo: Cargo | null;
  /** null: no vence (admin de un Partner, primer admin del Club). */
  venceEn: string | null;
};

export async function fetchMyInvitations(token: string): Promise<MyInvitationView[]> {
  const response = await fetch(`${API_URL}/invitations/mine`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? `No se pudieron cargar tus invitaciones (${response.status}).`);
  }
  return response.json();
}

export async function acceptMyInvitation(invitationId: string, token: string): Promise<void> {
  const response = await fetch(`${API_URL}/invitations/${invitationId}/accept`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? `No se pudo aceptar la invitación (${response.status}).`);
  }
}

export async function rejectMyInvitation(invitationId: string, token: string): Promise<void> {
  const response = await fetch(`${API_URL}/invitations/${invitationId}/reject`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? `No se pudo rechazar la invitación (${response.status}).`);
  }
}

// --- Convenios (pestaña Beneficios, módulo `convenio` de api-bizmeet) ---

export type NivelConvenio = 'BASICO' | 'MEDIO' | 'PREMIUM';

/** Vista pública de un convenio. El código/enlace nunca viene acá: solo por `revelarConvenio`. */
export type Convenio = {
  id: string;
  proveedor: string;
  nombre: string;
  subtitulo: string;
  descripcion: string;
  puntos: string[];
  condiciones: string;
  categoria: string;
  etiquetaPartner?: string;
  destacado?: string;
  tipo: 'BENEFICIO' | 'PROMOCIONAL';
  nivel: NivelConvenio;
  partnerId?: string;
  imagenUrl?: string;
  logoUrl?: string;
  /** ISO. */
  vigenciaHasta: string;
  accion: 'CODIGO' | 'ENLACE';
  /** Lo decide la API según el plan de la empresa activa: se lista igual, pero no se revela. */
  bloqueado: boolean;
  // Detalle extendido (pantalla Detalle de Convenio). Si un convenio no lo tiene, la clave no
  // viene en el JSON (ni como []): ocultar la sección.
  descripcionLarga?: string;
  etiquetas?: string[];
  /** `icono` es un nombre libre ("cloud", "percent", "headset"...) que mapea la app. */
  destacados?: { icono?: string; label: string; valor: string }[];
  elegibilidad?: { titulo: string; texto: string }[];
  pasos?: { titulo: string; texto: string }[];
};

export type RevelarConvenioResult = { codigo?: string; enlace?: string };

/** GET /convenios/:id?companyId= — mismo shape que un ítem del listado. */
export async function fetchConvenio(id: string, token: string, companyId?: string): Promise<Convenio> {
  const qs = companyId ? `?companyId=${companyId}` : '';
  const response = await fetch(`${API_URL}/convenios/${id}${qs}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? `No se pudo cargar el convenio (${response.status}).`);
  }
  return response.json();
}

/**
 * GET /convenios?companyId= — mismo criterio que `fetchPostsFeed`: sin `companyId` la API trata al
 * lector como perfil básico y devuelve todo `bloqueado`. ponytail: `categoria`/`q` del contrato sin
 * usar — la pantalla filtra en memoria (catálogo chico); pasarlos acá si la lista crece.
 */
export async function fetchConvenios(token: string, companyId?: string): Promise<Convenio[]> {
  const qs = companyId ? `?companyId=${companyId}` : '';
  const response = await fetch(`${API_URL}/convenios${qs}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? `No se pudieron cargar los convenios (${response.status}).`);
  }
  return (await response.json()) ?? [];
}

/** POST /convenios/:id/revelar?companyId= — `{ codigo }` o `{ enlace }`; 403 si está bloqueado. */
export async function revelarConvenio(id: string, token: string, companyId?: string): Promise<RevelarConvenioResult> {
  const qs = companyId ? `?companyId=${companyId}` : '';
  const response = await fetch(`${API_URL}/convenios/${id}/revelar${qs}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? `No se pudo canjear el convenio (${response.status}).`);
  }
  return response.json();
}

/** Respuesta de subir la foto de perfil. El backend puede devolver la URL final en Spaces o body vacío. */
export type UploadProfilePhotoResult = { fotoPerfilUrl?: string };

/** Sube/reemplaza la foto de perfil (DO Spaces del lado backend). El perfil del usuario debe existir ya. */
export async function uploadProfilePhoto(
  clerkUserId: string,
  uri: string,
  token: string,
  mimeType?: string,
): Promise<UploadProfilePhotoResult> {
  // `fetch(uri).blob()` sobre un archivo local (file:// o content://) no es confiable con el
  // fetch nuevo de Expo (SDK 54+): en algunos dispositivos devuelve el texto "File not found"
  // en vez del contenido real, sin tirar error. `File.upload` de expo-file-system lee el
  // archivo nativamente y hace el multipart él mismo, sin pasar por fetch/Blob.
  const { File, UploadType } = await import('expo-file-system');
  const file = new File(uri);
  const { status, body } = await file.upload(`${API_URL}/users/${clerkUserId}/photo`, {
    httpMethod: 'POST',
    uploadType: UploadType.MULTIPART,
    fieldName: 'file',
    mimeType: mimeType ?? 'image/jpeg',
    headers: { Authorization: `Bearer ${token}` },
  });
  let parsed: UploadProfilePhotoResult & { message?: string };
  try {
    parsed = JSON.parse(body);
  } catch {
    parsed = {};
  }
  if (status < 200 || status >= 300) {
    throw new Error(parsed.message ?? `No se pudo subir la foto de perfil (${status}).`);
  }
  return parsed;
}

const IDENTITY_DOCUMENT_ERRORS: Record<number, string> = {
  413: 'La identificación debe pesar 10 MB o menos.',
  415: 'La identificación debe ser una imagen JPG o PNG.',
};

/** POST /users/:clerkUserId/identity-document (multipart `file`, JPG/PNG ≤10 MB). Volver a subirla
 * la reemplaza y la deja otra vez en revisión. 404 si el perfil todavía no existe. */
export async function uploadIdentityDocument(
  clerkUserId: string,
  uri: string,
  token: string,
  mimeType?: string,
): Promise<DocumentoIdentidad> {
  const { File, UploadType } = await import('expo-file-system');
  const { status, body } = await new File(uri).upload(`${API_URL}/users/${clerkUserId}/identity-document`, {
    httpMethod: 'POST',
    uploadType: UploadType.MULTIPART,
    fieldName: 'file',
    // ponytail: sin `mimeType` se infiere por extensión (el picker devuelve JPG o PNG); si llega otro, el 415 lo explica.
    mimeType: mimeType ?? (uri.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg'),
    headers: { Authorization: `Bearer ${token}` },
  });
  let parsed: { documentoIdentidad?: DocumentoIdentidad; message?: string } = {};
  try {
    parsed = JSON.parse(body);
  } catch {
    // body no-JSON: se usa el mensaje por status
  }
  if (status < 200 || status >= 300 || !parsed.documentoIdentidad) {
    throw new Error(IDENTITY_DOCUMENT_ERRORS[status] ?? parsed.message ?? `No se pudo subir la identificación (${status}).`);
  }
  return parsed.documentoIdentidad;
}

/** Fuente para <Image> de la identificación: va contra la API con Bearer (no hay URL firmada).
 * Usar sin caché en disco: es un documento sensible (la API responde Cache-Control: no-store). */
export function identityDocumentSource(documento: DocumentoIdentidad, token: string) {
  return { uri: `${API_URL}${documento.url}`, headers: { Authorization: `Bearer ${token}` } };
}

// --- Mensajes / Conversaciones (módulo `conversation` de api-bizmeet, contrato d2bb99a) ---
// `companyId` es siempre la empresa ACTIVA (el extremo desde el que escribo). Errores: `message`
// de Nest, ya en español — se muestra tal cual.

/** Persona + empresa: un extremo de la conversación (RN-MSG-01). */
export type Participante = { userId: string; companyId: string };

/** Widget de cupos de la bandeja. `saldo`/`limite` null = el plan no permite iniciar. */
export type CupoConversaciones = {
  permitida: boolean;
  saldo: number | null;
  limite: number | null;
  /** `YYYY-MM-DD` (CDMX). */
  renuevaEl: string;
};

/** El otro extremo (bandeja y cabecera de la conversación). URLs firmadas: vencen a los 15 min. */
export type Contraparte = {
  userId: string;
  /** null si la persona no completó (o borró) su perfil. */
  nombre: string | null;
  /** Cargo en la empresa (PATCH .../members/:userId/cargo); null si no lo cargó. */
  cargo: Cargo | null;
  fotoUrl: string | null;
  /** null = empresa no disponible (eliminada). */
  empresa: { id: string; name: string; verified: boolean; logoUrl: string | null } | null;
};

export type ConversacionEnBandeja = {
  id: string;
  noLeidos: number;
  iniciadaPorMi: boolean;
  /** 'QR' = se inició escaneando un QR de contacto (etiqueta "Vía QR"). */
  origen: 'QR' | null;
  /** Empezó por MI QR y todavía no contesté: va en "Por QR", no en "Todas" (que un evento no
   * llene la bandeja). Al contestar pasa sola a "Todas". */
  pendingQR: boolean;
  /** `vistaPrevia` ya viene armada ("📷 Imagen" / "📄 nombre.pdf" si es un adjunto). */
  ultimoMensaje: { id: string; vistaPrevia: string; createdAt: string; esMio: boolean };
  contraparte: Contraparte;
};

export type Bandeja = { cupo: CupoConversaciones; items: ConversacionEnBandeja[] };

/** Adjunto de un mensaje. `url` firmada: vence a los 15 min y se regenera en cada lectura — si
 * una descarga falla, volver a pedir los mensajes. Las imágenes vuelven como image/webp. */
export type AdjuntoMensaje = {
  tipo: 'IMAGEN' | 'DOCUMENTO';
  key: string;
  nombre: string | null;
  bytes: number;
  contentType: string;
  url: string;
};

export type MensajeView = {
  id: string;
  conversationId: string;
  autor: Participante;
  texto: string | null;
  adjuntos: AdjuntoMensaje[];
  createdAt: string;
};

export type MensajesDeConversacion = {
  /** Cronológico (el más viejo primero). */
  items: MensajeView[];
  /** Mis mensajes con id <= este ya los leyó la contraparte; null = ninguno. */
  leidoHastaContraparte: string | null;
  /** Cabecera de la conversación. Viene sin cursor y con `before`; NO con `after` (polling). */
  contraparte?: Contraparte;
  /** 'QR' = sin reglas de plan para escribir (los dos extremos). Solo pasa de null a 'QR'. */
  origen?: 'QR' | null;
};

/** Antes de iniciar: si ya existe abre esa; si no, cuánto cupo consume (DC-14). */
export type PreviewConversation = {
  conversationId: string | null;
  requiereCupo: boolean;
  saldo: number | null;
  /** false = cupo agotado: deshabilitar el envío y ofrecer subir de plan. */
  puedeIniciar: boolean;
};

export type StartConversationResult = { conversationId: string; mensaje: MensajeView; cupoConsumido: boolean };

/** Los adjuntos van SIN `url` (máx. 5), tal como los devolvió `uploadConversationMedia`. */
export type MensajeInput = { texto?: string; adjuntos?: Omit<AdjuntoMensaje, 'url'>[] };

/** fetch a la API con el error de Nest (`message` + `status`) y 204 → undefined. */
async function apiRequest<T>(path: string, token: string, fallback: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { ...(init?.body ? { 'Content-Type': 'application/json' } : {}), Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw Object.assign(new Error(body?.message ?? `${fallback} (${response.status}).`), { status: response.status });
  }
  return response.status === 204 ? (undefined as T) : response.json();
}

// --- Comentarios de una publicación (T3.3) ---

export type ComentarioView = {
  id: string;
  postId: string;
  texto: string;
  createdAt: string;
  autor: Contraparte;
};

/** Tope de `texto` que valida POST /posts/:id/comments (400 si se pasa). */
export const COMENTARIO_MAX = 1000;

/** GET /posts/:id/comments — más nuevos primero, de a 20. Los ve quien ve la publicación en vista
 * COMPLETA; si no, 404. */
export async function fetchPostComments(
  postId: string,
  companyId: string,
  token: string,
  cursor?: string
): Promise<{ items: ComentarioView[]; nextCursor: string | null }> {
  const qs = new URLSearchParams({ companyId, ...(cursor && { cursor }) });
  return apiRequest(`/posts/${postId}/comments?${qs}`, token, 'No se pudieron cargar los comentarios');
}

/** POST /posts/:id/comments en nombre de `companyId`. 403 si `derechos.comment` lo niega; 422 si el
 * texto trae datos de contacto (`message` ya dice cuáles quitar). */
export async function createPostComment(postId: string, companyId: string, texto: string, token: string): Promise<ComentarioView> {
  return apiRequest(`/posts/${postId}/comments`, token, 'No se pudo publicar el comentario', {
    method: 'POST',
    body: JSON.stringify({ companyId, texto }),
  });
}

/** DELETE /posts/:id/comments/:commentId — solo los propios de la empresa activa (si no, 404). */
export async function deletePostComment(postId: string, commentId: string, companyId: string, token: string): Promise<void> {
  return apiRequest(`/posts/${postId}/comments/${commentId}?companyId=${companyId}`, token, 'No se pudo eliminar el comentario', {
    method: 'DELETE',
  });
}

// --- "Me gusta" de una publicación (T3.3) ---

/** PUT /posts/:id/like — idempotente. 403 si `derechos.comment` lo niega; 404 si no ve la publicación. */
export async function likePost(postId: string, companyId: string, token: string): Promise<PostLike> {
  return apiRequest(`/posts/${postId}/like?companyId=${companyId}`, token, 'No se pudo guardar tu Me gusta', { method: 'PUT' });
}

/** DELETE /posts/:id/like — idempotente. */
export async function unlikePost(postId: string, companyId: string, token: string): Promise<PostLike> {
  return apiRequest(`/posts/${postId}/like?companyId=${companyId}`, token, 'No se pudo quitar tu Me gusta', { method: 'DELETE' });
}

function conversationsRequest<T>(path: string, token: string, fallback: string, init?: RequestInit): Promise<T> {
  return apiRequest(`/conversations${path}`, token, fallback, init);
}

/** GET /conversations?companyId= — bandeja + cupos de la empresa activa. */
export async function fetchConversations(companyId: string, token: string): Promise<Bandeja> {
  const bandeja = await conversationsRequest<Bandeja | null>(`?companyId=${companyId}`, token, 'No se pudieron cargar tus conversaciones');
  return bandeja ?? { cupo: { permitida: false, saldo: null, limite: null, renuevaEl: '' }, items: [] };
}

/** GET /conversations/:id/messages — sin cursor: los últimos `limit`; `after`: polling; `before`:
 * historial. Orden ascendente. 404 si no soy un extremo, 403 si ya no soy miembro. */
export async function fetchConversationMessages(
  conversationId: string,
  companyId: string,
  token: string,
  range: { after?: string; before?: string; limit: number },
): Promise<MensajesDeConversacion> {
  const qs = new URLSearchParams({ companyId, limit: String(range.limit) });
  if (range.after) qs.set('after', range.after);
  if (range.before) qs.set('before', range.before);
  return conversationsRequest(`/${conversationId}/messages?${qs}`, token, 'No se pudieron cargar los mensajes');
}

/** POST /conversations/:id/messages — nunca consume cupo. 403 en perfil básico o bloqueada. */
export async function sendConversationMessage(
  conversationId: string,
  companyId: string,
  input: MensajeInput,
  token: string,
): Promise<MensajeView> {
  return conversationsRequest(`/${conversationId}/messages`, token, 'No se pudo enviar el mensaje', {
    method: 'POST',
    body: JSON.stringify({ companyId, ...input }),
  });
}

/** POST /conversations/:id/read (204) — marca leída hasta el último mensaje. */
export async function markConversationRead(conversationId: string, companyId: string, token: string): Promise<void> {
  await conversationsRequest(`/${conversationId}/read`, token, 'No se pudo marcar como leída', {
    method: 'POST',
    body: JSON.stringify({ companyId }),
  });
}

/** GET /conversations/preview — solo lee, no consume cupo. 400/403/404 como `startConversation`. */
export async function previewConversation(companyId: string, destinatario: Participante, token: string): Promise<PreviewConversation> {
  const qs = new URLSearchParams({
    companyId,
    destinatarioUserId: destinatario.userId,
    destinatarioCompanyId: destinatario.companyId,
  });
  return conversationsRequest(`/preview?${qs}`, token, 'No se pudo preparar la conversación');
}

/** POST /conversations (201) — primer mensaje. 403 (plan, bloqueada, destinatario no recibe), 404 (la
 * persona no es miembro activo o su empresa está fuera de tu red: mismo mensaje), 409 (cupo agotado). */
export async function startConversation(
  companyId: string,
  destinatario: Participante,
  input: MensajeInput,
  token: string,
): Promise<StartConversationResult> {
  return conversationsRequest('', token, 'No se pudo iniciar la conversación', {
    method: 'POST',
    body: JSON.stringify({ companyId, destinatario, ...input }),
  });
}

/** POST /conversations/media — multipart (`file` + companyId), antes de enviar el mensaje. 413/415
 * si pasa de 10 MB o el tipo no se admite (ver `MESSAGE_ATTACHMENT_TYPES` en chat-input-dock.tsx). */
export async function uploadConversationMedia(
  companyId: string,
  file: { uri: string; mimeType: string },
  token: string,
): Promise<AdjuntoMensaje> {
  const { File, UploadType } = await import('expo-file-system');
  const { status, body } = await new File(file.uri).upload(`${API_URL}/conversations/media`, {
    httpMethod: 'POST',
    uploadType: UploadType.MULTIPART,
    fieldName: 'file',
    mimeType: file.mimeType,
    parameters: { companyId },
    headers: { Authorization: `Bearer ${token}` },
  });
  let parsed: (AdjuntoMensaje & { message?: string }) | null = null;
  try {
    parsed = JSON.parse(body);
  } catch {
    // body no-JSON: mensaje genérico
  }
  if (status < 200 || status >= 300 || !parsed?.key) {
    throw new Error(parsed?.message ?? `No se pudo subir el archivo (${status}).`);
  }
  return parsed;
}

// --- QR de contacto en persona (módulo `contact-qr`) ---
// Saltea red y plan y no consume cupo. El QR lleva SOLO el token: sin deep link ni "compartir".

/** Mi QR. Vence a los 10 min (`expiresAt`, ISO): la pantalla lo renueva antes. */
export type ContactQr = { token: string; expiresAt: string };

/** La persona del QR escaneado. `conversationId` != null = ya hay chat entre los dos. */
export type ContactQrView = {
  userId: string;
  companyId: string;
  persona: { nombre: string | null; cargo: Cargo | null; fotoUrl: string | null };
  empresa: { name: string; verified: boolean };
  conversationId: string | null;
};

/** POST /contact-qr — QR de la empresa activa. */
export async function createContactQr(companyId: string, token: string): Promise<ContactQr> {
  return apiRequest('/contact-qr', token, 'No se pudo generar tu QR', { method: 'POST', body: JSON.stringify({ companyId }) });
}

/** GET /contact-qr/:token — 410 vencido, 400 inválido o propio (`status` en el error). */
export async function fetchContactQr(qrToken: string, companyId: string, token: string): Promise<ContactQrView> {
  return apiRequest(`/contact-qr/${encodeURIComponent(qrToken)}?companyId=${companyId}`, token, 'No se pudo leer el QR');
}

/** POST /conversations/qr — como `startConversation` pero con el token del QR en vez del
 * destinatario (sin cupo; 410 si el QR venció entre el escaneo y el envío). */
export async function startConversationFromQr(
  companyId: string,
  qrToken: string,
  input: MensajeInput,
  token: string,
): Promise<StartConversationResult> {
  return conversationsRequest('/qr', token, 'No se pudo iniciar la conversación', {
    method: 'POST',
    body: JSON.stringify({ companyId, token: qrToken, ...input }),
  });
}
