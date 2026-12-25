import { afterEach, expect, it } from 'vitest';
import { formatBirthDate, formatDni } from './memberFormat.js';

const { TZ } = process.env;
afterEach(() => {
  if (TZ === undefined) delete process.env.TZ;
  else process.env.TZ = TZ;
});

it.each(['America/Argentina/Cordoba', 'Asia/Tokyo'])('la fecha de nacimiento no se corre en %s', (tz) => {
  process.env.TZ = tz;
  expect(formatBirthDate('2012-03-01')).toBe('1 de marzo de 2012');
});

it('pone puntos a DNI de 7 y 8 dígitos', () => {
  expect(formatDni('7654321')).toBe('7.654.321');
  expect(formatDni('45123456')).toBe('45.123.456');
});

it('un DNI que no se pudo leer no rompe la pantalla', () => {
  expect(formatDni(null)).toBe('No disponible');
});
