// Amplify corta los pedidos de más de 6 MB y un formulario puede llevar 6 fotos.
export const MAX_IMAGE_BYTES = 900 * 1024;
const MAX_EDGE = 2000;
// Los mismos formatos que acepta server/middleware/processImage.js.
const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const PANEL = {
  maxBytes: MAX_IMAGE_BYTES,
  accepted: ACCEPTED,
  attempts: [
    [MAX_EDGE, 0.85],
    [MAX_EDGE, 0.7],
    [1600, 0.7],
    [1200, 0.6],
  ],
};
// El código del DNI tiene barras muy finas: nunca baja de 2600 px. El servidor lo busca a 3200.
const DNI = {
  maxBytes: 5 * 1024 * 1024,
  accepted: ['image/jpeg', 'image/png', 'image/webp'],
  // El servidor rechaza las de más de 25 megapíxeles, aunque pesen poco.
  maxPixels: 25_000_000,
  attempts: [
    [3200, 0.92],
    [3200, 0.85],
    [2600, 0.9],
    [2600, 0.8],
    [2600, 0.7],
  ],
};

async function decode(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } catch {
    URL.revokeObjectURL(url);
    throw new Error(`No se pudo leer "${file.name}". Probá con una foto JPG, PNG o WebP.`);
  }
}

function toJpeg(img, maxEdge, quality) {
  // naturalWidth/Height y drawImage ya respetan la orientación EXIF.
  const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext('2d');
  // JPEG no tiene transparencia: sin este fondo quedaría negra.
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
}

/** Devuelve el archivo tal cual si ya es liviano; si no, una copia JPEG que entra en el límite. */
export async function shrinkImage(file, { maxBytes, accepted, maxPixels, attempts } = PANEL) {
  const isLight = file.size <= maxBytes && accepted.includes(file.type);
  if (isLight && !maxPixels) return file;

  const img = await decode(file);
  try {
    if (isLight && img.naturalWidth * img.naturalHeight <= maxPixels) return file;
    for (const [maxEdge, quality] of attempts) {
      const blob = await toJpeg(img, maxEdge, quality);
      if (blob && blob.size <= maxBytes) {
        return new File([blob], file.name, { type: 'image/jpeg', lastModified: file.lastModified });
      }
    }
  } finally {
    URL.revokeObjectURL(img.src);
  }
  throw new Error(`"${file.name}" es demasiado pesada incluso después de achicarla. Probá con otra foto.`);
}

export const shrinkDniPhoto = (file) => shrinkImage(file, DNI);
