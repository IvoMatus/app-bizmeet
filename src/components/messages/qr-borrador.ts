const RESTO = 'en el evento y me gustaría retomar lo que conversamos. ¿Coordinamos una llamada esta semana?';

/**
 * Mensaje precargado en el chat NUEVO que se abre tras escanear un QR, con los datos de quien
 * escanea. Si falta el nombre o la empresa, la frase se acorta sin dejar huecos. Sin imports, para
 * que `node scripts/check-qr-borrador.mjs` lo pueda probar.
 */
export function qrBorrador(miNombre?: string | null, miEmpresa?: string | null): string {
  const nombre = miNombre?.trim();
  const empresa = miEmpresa?.trim();
  const quien = nombre && empresa ? `soy ${nombre}, de ${empresa}` : nombre ? `soy ${nombre}` : empresa ? `soy de ${empresa}` : null;
  return quien ? `Hola, ${quien}. Nos conocimos ${RESTO}` : `Hola, nos conocimos ${RESTO}`;
}
