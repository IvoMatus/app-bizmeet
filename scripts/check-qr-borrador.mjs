// Check de qrBorrador: `node scripts/check-qr-borrador.mjs` (Node ≥ 23.6 importa .ts sin flags).
import assert from 'node:assert/strict';

import { qrBorrador } from '../src/components/messages/qr-borrador.ts';

const RESTO = 'en el evento y me gustaría retomar lo que conversamos. ¿Coordinamos una llamada esta semana?';

assert.equal(qrBorrador('Ana López', 'Acme'), `Hola, soy Ana López, de Acme. Nos conocimos ${RESTO}`);
assert.equal(qrBorrador('Ana López', null), `Hola, soy Ana López. Nos conocimos ${RESTO}`);
assert.equal(qrBorrador(null, 'Acme'), `Hola, soy de Acme. Nos conocimos ${RESTO}`);
assert.equal(qrBorrador(undefined, undefined), `Hola, nos conocimos ${RESTO}`);
assert.equal(qrBorrador('  ', ' '), `Hola, nos conocimos ${RESTO}`);
console.log('qrBorrador OK');
