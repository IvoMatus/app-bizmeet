import MX from './regions/MX.json';

/** Catálogos compartidos por el registro (paso 1) y Editar perfil.
 * ponytail: listas fijas hasta que el backend publique catálogos de países/idiomas (los que vienen
 * de la API: GET /catalogs/rubros, /catalogs/productos y /catalogs/cargos — ver utils/api.ts). */
export const LANGUAGES = ['Español', 'Inglés', 'Portugués'];

type RegionCatalog = {
  name: string;
  /** { region (1.er nivel administrativo): [subregión (2.º nivel), ...] } — un JSON por país en ./regions. */
  data: Record<string, string[]>;
  labels: { region: string; subregion: string };
};

/** Ubicación por país. La clave es el `pais` que guarda la API ("MX"); `estado`/`comuna` se guardan
 * con el nombre exacto del JSON (la API los valida contra el mismo catálogo). Para sumar un país:
 * agregar su JSON y una entrada acá — el selector de país aparece solo con más de uno. */
export const REGIONS: Record<string, RegionCatalog> = {
  MX: { name: 'México 🇲🇽', data: MX, labels: { region: 'Estado', subregion: 'Municipio' } },
};

export const COUNTRIES = Object.entries(REGIONS).map(([value, { name }]) => ({ label: name, value }));

// ponytail: Set — Oaxaca repite 2 nombres en el JSON (municipios distintos, mismo nombre); sin
// dedupe chocan las keys de la lista. Para la API da igual: valida el nombre.
const toOptions = (names: string[]) =>
  [...new Set(names)].sort((a, b) => a.localeCompare(b, 'es')).map((name) => ({ label: name, value: name }));

export const regionOptions = (pais: string) => toOptions(Object.keys(REGIONS[pais]?.data ?? {}));
export const subregionOptions = (pais: string, region: string) => toOptions(REGIONS[pais]?.data[region] ?? []);
