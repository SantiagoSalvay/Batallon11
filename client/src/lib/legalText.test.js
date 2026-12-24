import { describe, expect, it, test } from 'vitest';
import LEGAL from '../../../shared/legal.json';
import { parseLegalText } from './legalText.js';

const DOCS = import.meta.glob('../legal/*.json', { eager: true, import: 'default' });

describe('parseLegalText', () => {
  it('reemplaza datos y arma enlaces, aunque el dato tenga corchetes', () => {
    const data = { mail: 'datos@ejemplo.test', cuit: '[COMPLETAR: CUIT]' };
    expect(parseLegalText('Escribí a [{{mail}}](mailto:{{mail}}) o mirá [{{cuit}}](/cookies#tabla).', data)).toEqual([
      'Escribí a ',
      { label: 'datos@ejemplo.test', href: 'mailto:datos@ejemplo.test' },
      ' o mirá ',
      { label: '[COMPLETAR: CUIT]', href: '/cookies#tabla' },
      '.',
    ]);
  });

  it('si falta el email, muestra el marcador sin enlace', () => {
    const data = { mail: '[COMPLETAR: email]' };
    expect(parseLegalText('[{{mail}}](mailto:{{mail}})', data)).toEqual(['[COMPLETAR: email]']);
  });

  test.each(['javascript:alert', '//otro.test', 'http://otro.test'])('no enlaza %s', (href) => {
    expect(parseLegalText(`[x](${href})`, {})).toEqual(['x']);
  });
});

test.each(Object.entries(DOCS))('%s tiene la forma esperada y solo usa claves que existen', (_, doc) => {
  const used = [...JSON.stringify(doc).matchAll(/\{\{(.*?)\}\}/g)].map((m) => m[1]);
  expect(Object.keys(LEGAL)).toEqual(expect.arrayContaining(used));
  expect(doc.title && doc.summary.length).toBeTruthy();
  const ids = doc.sections.map((s) => s.id);
  expect(new Set(ids).size).toBe(ids.length);
  const known = (b) => typeof b === 'string' || b.list || b.quote || b.cookieTable || b.cookiePreferences;
  expect(doc.sections.flatMap((s) => s.blocks).every(known)).toBe(true);
});
