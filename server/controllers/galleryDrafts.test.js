const photos = [{ imageUrl: '/uploads/borrador.webp' }, { imageUrl: '/uploads/visible.webp' }];
const gallery = {
  findMany: async ({ where }) => photos.filter((p) => !where.imageUrl.notIn.includes(p.imageUrl)),
};
globalThis.__batallonPrisma = {
  publicacion: { findMany: async () => [] },
  imagenPublicacion: {
    findMany: async ({ where }) =>
      where.publicacion.published === false ? [{ rutaOptimizada: '/uploads/borrador.webp' }] : [],
  },
  imagenGaleria: gallery,
  imagenGaleriaEtapa: gallery,
};
const { listImages } = require('./galleryController');
const {
  listMixedImages,
  listImagesBySlug,
  listImagesByStageSlug,
} = require('./stageGalleryController');
const { getStageBySlug } = require('./stageController');

test.each([
  ['general', listImages],
  ['de la portada', listMixedImages],
  ['de etapa', listImagesBySlug],
  ['de etapa en el panel', listImagesByStageSlug],
  ['de la página de etapa', getStageBySlug],
])('la galería %s no muestra fotos de un borrador', async (_name, handler) => {
  const json = vi.fn();
  await handler({ params: { slug: 'soles' }, query: { stageSlug: 'soles' } }, { json }, (err) => {
    throw err;
  });
  const body = json.mock.calls[0][0];
  expect((body.gallery ?? body).map((p) => p.imageUrl)).toEqual(['/uploads/visible.webp']);
});
