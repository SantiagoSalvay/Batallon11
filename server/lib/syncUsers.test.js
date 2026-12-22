import { describe, expect, it } from 'vitest';
import { isStrongPassword } from './syncUsers.js';

describe('isStrongPassword', () => {
  it('rechaza cortas y las claves predecibles que usaba el proyecto', () => {
    for (const p of ['corta1!', 'Admin123!', 'CoordCaminantes123!', 'CoordRastreadores123!']) {
      expect(isStrongPassword(p)).toBe(false);
    }
  });
  it('acepta una frase larga', () => {
    expect(isStrongPassword('mate-fogon-carpa-rio-82')).toBe(true);
  });
});
