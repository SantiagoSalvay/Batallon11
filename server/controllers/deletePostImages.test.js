const { mkdtempSync, writeFileSync, existsSync } = require('fs');
const os = require('os');
const path = require('path');

const dir = mkdtempSync(path.join(os.tmpdir(), 'b11-'));
process.env.UPLOAD_DIR = dir;
delete process.env.BUCKET_NAME;

// Doble en memoria de las tablas que toca el borrado.
const tables = { publicacion: [], imagenPublicacion: [], imagenGaleria: [], imagenGaleriaEtapa: [] };
const matches = (row, where) =>
  Object.entries(where).every(([k, v]) => (v?.in ? v.in.includes(row[k]) : row[k] === v));
const model = (name) => ({
  findUnique: async ({ where }) => tables[name].find((row) => matches(row, where)) ?? null,
  findMany: async ({ where }) => tables[name].filter((row) => matches(row, where)),
  count: async ({ where }) => tables[name].filter((row) => matches(row, where)).length,
  deleteMany: async ({ where }) => {
    tables[name] = tables[name].filter((row) => !matches(row, where));
  },
  delete: async ({ where }) => {
    tables[name] = tables[name].filter((row) => !matches(row, where));
    tables.imagenPublicacion = tables.imagenPublicacion.filter((i) => i.publicacionId !== where.id);
  },
});
globalThis.__batallonPrisma = {
  ...Object.fromEntries(Object.keys(tables).map((name) => [name, model(name)])),
  $transaction: (ops) => Promise.all(ops),
};
const { deletePost } = require('./postController');
const { deleteStagePost } = require('./stagePostController');

test.each([
  ['general', deletePost, null, 'imagenGaleria'],
  ['de etapa', deleteStagePost, 'soles', 'imagenGaleriaEtapa'],
])('borrar una publicación %s saca su foto de la galería y no toca las demás', async (_n, handler, stageSlug, gallery) => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  for (const name of ['propia.webp', 'suelta.webp']) writeFileSync(path.join(dir, name), 'x');
  tables.publicacion = [{ id: 1, stageSlug }];
  tables.imagenPublicacion = [{ publicacionId: 1, rutaOptimizada: '/uploads/propia.webp' }];
  tables[gallery] = [{ imageUrl: '/uploads/propia.webp' }, { imageUrl: '/uploads/suelta.webp' }];

  const res = { json: vi.fn() };
  const req = { params: { id: '1' }, user: { id: 9, role: 'ADMIN' }, get: () => null, headers: {} };
  await handler(req, res, (err) => {
    throw err;
  });

  expect(res.json).toHaveBeenCalledWith({ ok: true });
  expect(tables.publicacion).toEqual([]);
  expect(tables[gallery]).toEqual([{ imageUrl: '/uploads/suelta.webp' }]);
  await vi.waitFor(() => expect(existsSync(path.join(dir, 'propia.webp'))).toBe(false));
  expect(existsSync(path.join(dir, 'suelta.webp'))).toBe(true);
});
