import { expect, it } from 'vitest';
import { loginErrorMessage } from './loginError.js';

const err = (status, headers) => ({ response: { status, headers } });

it('distingue cada falla del ingreso', () => {
  expect(loginErrorMessage({})).toContain('conexión');
  expect(loginErrorMessage(err(401))).toContain('contraseña');
  expect(loginErrorMessage(err(401), true)).toContain('código');
  expect(loginErrorMessage(err(429, { 'retry-after': '840' }))).toContain('14 minutos');
  expect(loginErrorMessage(err(429, {}))).toContain('un minuto');
  expect(loginErrorMessage(err(409))).toContain('otra vez');
  expect(loginErrorMessage(err(500))).toContain('servidor');
});
