import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MAX_IMAGE_BYTES, shrinkDniPhoto, shrinkImage } from './shrinkImage.js';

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

describe('shrinkDniPhoto', () => {
  const MAX = 5 * 1024 * 1024;

  it('hasta 5 MB no la toca, salvo que el servidor no acepte el formato', async () => {
    const file = fileOf(MAX);
    expect(await shrinkDniPhoto(file)).toBe(file);
    blobSizes = [10];
    expect((await shrinkDniPhoto(fileOf(20, 'image/gif'))).type).toBe('image/jpeg');
  });

  it('achica la que pesa poco pero pasa los megapíxeles que acepta el servidor', async () => {
    vi.stubGlobal('Image', class {
      naturalWidth = 8000;
      naturalHeight = 6000;
      decode = async () => {};
    });
    blobSizes = [10];
    await shrinkDniPhoto(fileOf(20));
    expect(calls.at(-1)).toEqual(['draw', 3200, 2400]);
  });

  it('nunca baja de 2600 px de lado mayor, y si no entra avisa', async () => {
    blobSizes = Array(9).fill(MAX + 1);
    await expect(shrinkDniPhoto(fileOf(MAX + 1))).rejects.toThrow('demasiado pesada');
    const edges = calls.filter(([kind]) => kind === 'draw').map(([, , height]) => height);
    expect(Math.max(...edges)).toBe(3200);
    expect(Math.min(...edges)).toBe(2600);
  });
});
