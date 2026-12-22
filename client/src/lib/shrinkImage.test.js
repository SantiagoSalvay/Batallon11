import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MAX_IMAGE_BYTES, shrinkImage } from './shrinkImage.js';

const fileOf = (size, type = 'image/jpeg') =>
  new File([new Uint8Array(size)], 'foto.png', { type, lastModified: 5 });

let calls;
let blobSizes;

beforeEach(() => {
  calls = [];
  blobSizes = [];
  URL.createObjectURL = () => 'blob:x';
  URL.revokeObjectURL = () => {};
  vi.stubGlobal('Image', class {
    naturalWidth = 3000;
    naturalHeight = 6000;
    decode = async () => {};
  });
  const ctx = {
    fillRect: () => calls.push(['fill', ctx.fillStyle]),
    drawImage: (_img, _x, _y, w, h) => calls.push(['draw', w, h]),
  };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx);
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb, type) =>
    cb(new Blob([new Uint8Array(blobSizes.shift() ?? MAX_IMAGE_BYTES + 1)], { type }))
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('shrinkImage', () => {
  it('no toca los archivos livianos', async () => {
    const file = fileOf(MAX_IMAGE_BYTES);
    expect(await shrinkImage(file)).toBe(file);
  });

  it('achica a 2000px con fondo blanco y conserva nombre y fecha', async () => {
    blobSizes = [1000];
    const out = await shrinkImage(fileOf(MAX_IMAGE_BYTES + 1, 'image/png'));
    expect(calls).toEqual([['fill', '#fff'], ['draw', 1000, 2000]]);
    expect([out.size, out.type, out.name, out.lastModified]).toEqual([1000, 'image/jpeg', 'foto.png', 5]);
  });

  it('baja la calidad hasta entrar en el límite', async () => {
    blobSizes = [MAX_IMAGE_BYTES + 1, MAX_IMAGE_BYTES];
    expect((await shrinkImage(fileOf(MAX_IMAGE_BYTES + 1))).size).toBe(MAX_IMAGE_BYTES);
  });

  it('convierte formatos que el servidor no acepta, aunque sean livianos', async () => {
    blobSizes = [10];
    expect((await shrinkImage(fileOf(20, 'image/heic'))).type).toBe('image/jpeg');
  });

  it('avisa si no entra o si no se puede leer', async () => {
    await expect(shrinkImage(fileOf(MAX_IMAGE_BYTES + 1))).rejects.toThrow('demasiado pesada');
    vi.stubGlobal('Image', class {
      decode = async () => {
        throw new Error('x');
      };
    });
    await expect(shrinkImage(fileOf(5, 'text/plain'))).rejects.toThrow('No se pudo leer');
  });
});
