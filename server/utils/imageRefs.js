const fs = require('fs');
const prisma = require('../config/prisma');
const { deleteOldFileFromUrl } = require('./fileUrl');
const { uploadDir } = require('../middleware/upload');

function normalizeRef(ref) {
  if (!ref || typeof ref !== 'string') return null;
  return ref.replace(/^\//, '');
}

/**
 * Cuenta cuántas filas de la base de datos siguen apuntando a una imagen.
 * Sirve para no borrar del storage un archivo que todavía se usa en otro
 * lugar (por ejemplo, una foto de publicación que también está en la galería).
 */
async function countImageRefs(ref) {
  const key = normalizeRef(ref);
  if (!key) return 0;
  const variants = [key, `/${key}`];

  const [pub, gal, galEtapa] = await Promise.all([
    prisma.imagenPublicacion.count({ where: { rutaOptimizada: { in: variants } } }),
    prisma.imagenGaleria.count({ where: { imageUrl: { in: variants } } }),
    prisma.imagenGaleriaEtapa.count({ where: { imageUrl: { in: variants } } }),
  ]);

  return pub + gal + galEtapa;
}

/**
 * La galería muestra las mismas fotos que las publicaciones, con la misma
 * referencia: esto las saca de ahí. Devuelve las operaciones sin ejecutar para
 * poder sumarlas a una transacción.
 */
function removeFromGalleries(refs) {
  const where = { imageUrl: { in: refs } };
  return [
    prisma.imagenGaleria.deleteMany({ where }),
    prisma.imagenGaleriaEtapa.deleteMany({ where }),
  ];
}

/** Filtro para listar galerías: las fotos de un borrador recién aparecen cuando se publica. */
async function notFromDrafts() {
  const drafts = await prisma.imagenPublicacion.findMany({
    where: { publicacion: { published: false } },
    select: { rutaOptimizada: true },
  });
  return { imageUrl: { notIn: drafts.map((img) => img.rutaOptimizada) } };
}

/**
 * Borra el archivo del storage (o disco) sólo si ninguna fila de la base de
 * datos lo sigue referenciando. Debe llamarse DESPUÉS de borrar las filas
 * correspondientes en la base.
 */
async function deleteImageIfUnused(ref) {
  if (!ref) return;
  const stillUsed = await countImageRefs(ref);
  if (stillUsed > 0) return;
  await deleteOldFileFromUrl(fs, ref, uploadDir);
}

async function deleteImagesIfUnused(refs) {
  await Promise.all((refs || []).map((ref) => deleteImageIfUnused(ref)));
}

module.exports = {
  countImageRefs,
  deleteImageIfUnused,
  deleteImagesIfUnused,
  notFromDrafts,
  removeFromGalleries,
};
