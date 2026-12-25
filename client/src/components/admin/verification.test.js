import { expect, it } from 'vitest';
import { autoText, statusText } from './verification.js';

it('dice qué datos difieren', () => {
  expect(autoText('NO_COINCIDE', ['firstName', 'dni', 'birthDate']).detail).toBe(
    'Difiere: el nombre, el número de DNI y la fecha de nacimiento.'
  );
  expect(autoText('NO_COINCIDE', ['adult']).detail).toBe('Según el código, todavía no cumplió 18 años.');
});

it('sin resultado o ilegible, nunca dice que coincide', () => {
  expect(autoText('ILEGIBLE').label).toBe('No se pudo leer');
  expect(autoText(null).label).toBe('No se pudo leer');
});

it('describe el estado de la cuenta', () => {
  expect(statusText(undefined)).toBe('Falta su DNI');
  expect(statusText({ status: 'EN_REVISION', method: 'EN_PERSONA' })).toBe('Va a mostrar el DNI en persona');
  expect(
    statusText({ status: 'VERIFICADA', method: 'FOTO', decidedAt: '2026-12-01T15:00:00Z', decidedBy: 'Ana' })
  ).toBe('Verificada con foto el 1 de diciembre de 2026 por Ana');
});
