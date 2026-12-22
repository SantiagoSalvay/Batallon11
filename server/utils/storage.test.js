import { describe, expect, it } from 'vitest';
import { buildStorageKey, isStorageKey, resolveStorageUrl } from './storage.js';

const filename = `${'a1'.repeat(16)}.webp`;

describe('storage', () => {
  it('reconoce y resuelve las keys que genera', () => {
    for (const stageSlug of [null, 'soles', 'pioneros-fuegos']) {
      const key = buildStorageKey({ kind: 'galerias', stageSlug, filename });
      expect(isStorageKey(key)).toBe(true);
      expect(resolveStorageUrl(key)).toBe(`/media/${key}`);
    }
  });

  it('rechaza cualquier otra ruta del bucket', () => {
    for (const key of ['../secreto', 'backup.sql', `Galerias/../${filename}`, `Otra/HyP/${filename}`, undefined]) {
      expect(isStorageKey(key)).toBe(false);
    }
  });

  it('no toca rutas locales', () => {
    expect(resolveStorageUrl('/uploads/x.webp')).toBe('/uploads/x.webp');
    expect(resolveStorageUrl(null)).toBe(null);
  });
});
