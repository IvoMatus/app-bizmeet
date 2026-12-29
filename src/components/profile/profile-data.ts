
import { PLAN_LABEL, TIPO_LABEL } from '@/components/company/company-card';
import type { CompanyContext, DocumentoIdentidad, MyCompany, UserProfileView } from '@/utils/api';

// Vista Perfil del usuario logueado (real, api-bizmeet) + mapper del form de Editar Perfil.

const NO_DATA = '—';

const COUNTRY_LABELS: Record<string, string> = { MX: 'México' };
// `estado`/`comuna` ya se guardan con el nombre del catálogo (constants/catalogs.ts) y se muestran
// tal cual. ponytail: fallback solo para perfiles viejos con el código de relleno 'CDMX' — borrar
// cuando backend migre esos datos.
const STATE_LABELS: Record<string, string> = { CDMX: 'Ciudad de México' };

const birthDateFormatter = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });

function formatBirthDate(iso: string): string {
  return birthDateFormatter.format(new Date(iso));
}

function calculateAge(iso: string): number {
  const birth = new Date(iso);
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const beforeBirthdayThisYear =
    now.getMonth() < birth.getMonth() || (now.getMonth() === birth.getMonth() && now.getDate() < birth.getDate());
  if (beforeBirthdayThisYear) age -= 1;
  return age;
}

export type ProfileData = {
  fullName: string;
  /** Cargo / posición ejecutiva: no existe en el modelo de User — vacío a propósito, el hero lo
   * oculta en vez de mostrar "—" (ver profile-hero.tsx). */
  role: string;
  birthDateLabel: string;
  ageLabel: string;
  contactLanguage: string;
  contactLanguageDetail: string;
  residence: { country: string; countryCode: string; detail: string };
  phone: string;
  curp: string;
  email: string;
  /** Identificación oficial (tarjeta KYC); no viene si todavía no la subió. */
  documentoIdentidad?: DocumentoIdentidad;
  /** null = sin foto: `PersonAvatar` muestra la silueta genérica (igual que header y tab Perfil). */
  avatarUrl: string | null;
};

/**
 * Etiqueta bajo el nombre: plan vigente de la empresa activa, tal como lo calcula la API
 * (`contexto.plan`, no `company.plan`, que es el elegido aunque no esté pago). null mientras carga, para
 * no mostrar "Perfil Básico" por un instante. Partner y Club no tienen plan (la API ignora el que
 * traen guardado): llevan su tipo.
 */
export function activePlanLabel(active: MyCompany | null | undefined, context: CompanyContext | null): string | null {
  if (active === null) return 'Perfil Básico';
  if (!active || !context) return null;
  const { tipoEmpresa, plan, bloqueada } = context.contexto;
  if (bloqueada) return 'Perfil Básico';
  if (tipoEmpresa !== 'CLIENTE') return TIPO_LABEL[tipoEmpresa];
  return plan === 'PERFIL_BASICO' ? 'Perfil Básico' : `Plan ${PLAN_LABEL[plan]}`;
}

/**
 * Arma la vista Perfil del usuario logueado con lo que ya devuelve api-bizmeet (nombre, foto,
 * celular, fecha de nacimiento + edad calculada, idiomas, residencia, CURP) + correo
 * de Clerk. Cargo y KYC todavía no tienen fuente propia (KYC queda en "—"; cargo vacío, ver
 * `role`). Contraseña/robustez/2FA se sacaron del todo del Perfil — son de Clerk, no de
 * api-bizmeet (misma decisión que en editar.tsx, ya confirmada).
 */
export function buildProfileData(api: UserProfileView, clerk: { email?: string }): ProfileData {
  const idiomas = api.idiomas ?? [];
  const countryLabel = COUNTRY_LABELS[api.pais] ?? api.pais;
  const stateLabel = STATE_LABELS[api.estado] ?? api.estado;

  return {
    fullName: [api.nombre, api.apellidoPaterno, api.apellidoMaterno].filter(Boolean).join(' '),
    role: '',
    birthDateLabel: api.fechaNacimiento ? formatBirthDate(api.fechaNacimiento) : NO_DATA,
    ageLabel: api.fechaNacimiento ? `${calculateAge(api.fechaNacimiento)} años` : NO_DATA,
    contactLanguage: idiomas[0] ?? NO_DATA,
    contactLanguageDetail: idiomas.slice(1).join(' / ') || NO_DATA,
    residence: {
      country: countryLabel,
      countryCode: api.pais || NO_DATA,
      detail: api.pais ? `${countryLabel}, ${stateLabel} • ${api.comuna}` : NO_DATA,
    },
    phone: api.celular || NO_DATA,
    curp: api.curp || NO_DATA,
    email: clerk.email ?? NO_DATA,
    documentoIdentidad: api.documentoIdentidad,
    avatarUrl: api.fotoPerfilUrl ?? null,
  };
}

export type EditProfileForm = {
  firstName: string;
  paternalLastName: string;
  maternalLastName: string;
  /** Código de país (`pais` en la API, p. ej. "MX"). */
  country: string;
  state: string;
  municipality: string;
  phone: string;
  languages: string[];
  curp: string;
  birthDateLabel: string;
  ageLabel: string;
  email: string;
};

/** Mapea el perfil real al form de Editar Perfil. `curp`/fecha de nacimiento no se editan porque
 * el backend los ignora si se mandan. */
export function buildEditProfileForm(api: UserProfileView, email: string): EditProfileForm {
  const idiomas = api.idiomas ?? [];
  return {
    firstName: api.nombre,
    paternalLastName: api.apellidoPaterno,
    maternalLastName: api.apellidoMaterno ?? '',
    country: api.pais,
    state: api.estado,
    municipality: api.comuna,
    phone: api.celular,
    languages: idiomas,
    curp: api.curp,
    birthDateLabel: api.fechaNacimiento ? formatBirthDate(api.fechaNacimiento) : NO_DATA,
    ageLabel: api.fechaNacimiento ? `${calculateAge(api.fechaNacimiento)} años` : NO_DATA,
    email,
  };
}
