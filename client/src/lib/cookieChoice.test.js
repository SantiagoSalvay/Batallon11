import { expect, it, test } from 'vitest';
import { CHOICE_VERSION, parseChoice } from './cookieChoice.js';

const saved = (changes) =>
  JSON.stringify({ version: CHOICE_VERSION, date: '2026-01-10T12:00:00.000Z', external: true, ...changes });

it('la elección vale 12 meses y después se vuelve a preguntar', () => {
  expect(parseChoice(saved(), new Date('2027-01-10T11:59:00Z'))).toEqual({ external: true });
  expect(parseChoice(saved(), new Date('2027-01-10T12:00:00Z'))).toBeNull();
});

test.each([
  ['otra versión', saved({ version: CHOICE_VERSION + 1 })],
  ['fecha futura', saved({ date: '2030-01-01T00:00:00.000Z' })],
  ['fecha rota', saved({ date: 'x' })],
  ['permiso que no es booleano', saved({ external: 'si' })],
  ['nada guardado', null],
  ['texto roto', '{'],
])('vuelve a preguntar con %s', (_, raw) => {
  expect(parseChoice(raw, new Date('2026-06-01T00:00:00Z'))).toBeNull();
});
