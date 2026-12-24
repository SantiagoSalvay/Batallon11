import { describe, expect, it, test } from 'vitest';
import { isMinor, registerErrorMessage, todayInCordoba, validateRegister } from './register.js';

const TODAY = '2026-06-15';
const adult = {
  firstName: 'Ana',
  lastName: 'Prueba',
  dni: '30.123.456',
  birthDate: '1990-05-04',
  address: 'Calle Falsa 123',
  guardianName: '',
  guardianPhone: '',
  phone: '+54 (351) 555-0000',
  email: 'ana@example.com',
  password: 'una clave larga',
  passwordConfirm: 'una clave larga',
  acceptTerms: true,
  consent: true,
  photoConsent: false,
};
const errorsOf = (changes) => Object.keys(validateRegister({ ...adult, ...changes }, TODAY));

it('hoy es el día de Córdoba, no el de UTC', () => {
  expect(todayInCordoba(new Date('2026-06-15T02:59:00Z'))).toBe('2026-06-14');
  expect(todayInCordoba(new Date('2026-06-15T03:00:00Z'))).toBe('2026-06-15');
});

test.each([
  ['2008-06-15', false],
  ['2008-06-16', true],
  ['2026-06-15', true],
  ['1990-01-01', false],
  ['', false],
])('isMinor(%s) es %s', (birthDate, expected) => {
  expect(isMinor(birthDate, TODAY)).toBe(expected);
});

it('quien nació un 29 de febrero cumple el 1 de marzo si el año no es bisiesto', () => {
  expect(isMinor('2008-02-29', '2026-02-28')).toBe(true);
  expect(isMinor('2008-02-29', '2026-03-01')).toBe(false);
});

describe('validateRegister', () => {
  it('acepta un registro válido de un adulto', () => {
    expect(errorsOf({})).toEqual([]);
  });

  it('la autorización de fotos no condiciona el registro', () => {
    expect(errorsOf({ photoConsent: true })).toEqual([]);
    expect(errorsOf({ photoConsent: undefined })).toEqual([]);
  });

  it('a un menor le exige el adulto responsable', () => {
    expect(errorsOf({ birthDate: '2015-01-01' })).toEqual(['guardianName', 'guardianPhone']);
    expect(
      errorsOf({ birthDate: '2015-01-01', guardianName: 'Eva Prueba', guardianPhone: '3515550001' })
    ).toEqual([]);
  });

  test.each([
    ['firstName', '   '],
    ['lastName', 'x'.repeat(81)],
    ['dni', '123456'],
    ['dni', '1234567a'],
    ['birthDate', ''],
    ['birthDate', '2023-02-30'],
    ['birthDate', '1899-12-31'],
    ['birthDate', '2026-06-16'],
    ['address', ' abc '],
    ['phone', '155 0000'],
    ['phone', '351555000a1'],
    ['email', 'ana@example'],
    ['email', 'Ana@Batallon11.com '],
    ['passwordConfirm', 'otra'],
    ['acceptTerms', false],
    ['consent', false],
  ])('rechaza %s = "%s"', (field, value) => {
    expect(errorsOf({ [field]: value })).toEqual([field]);
  });

  test.each(['corta', 'administrador123', 'x'.repeat(257)])('rechaza la contraseña %s', (password) => {
    expect(errorsOf({ password, passwordConfirm: password })).toEqual(['password']);
  });
});

it('las fallas generales no piden recargar la página', () => {
  expect(registerErrorMessage({})).toContain('conexión');
  expect(registerErrorMessage({ response: { status: 403 } })).not.toContain('Recargala');
  expect(registerErrorMessage({ response: { status: 429, headers: { 'retry-after': '600' } } })).toContain(
    '10 minutos'
  );
});
