let where;
globalThis.__batallonPrisma = { publicacion: { findMany: async (args) => ((where = args.where), []) } };
const { listPosts } = require('./postController');

async function list(query, role) {
  const headers = {};
  const res = { set: (k, v) => (headers[k] = v), json() {} };
  await listPosts({ query, user: role && { role } }, res, (err) => {
    throw err;
  });
  return headers['Cache-Control'];
}

describe('listPosts', () => {
  it('muestra borradores sólo a ADMIN y EDITOR, y sin guardarlos en el CDN', async () => {
    for (const role of ['ADMIN', 'EDITOR']) {
      expect(await list({ drafts: '1' }, role)).toBe('no-store');
      expect(where).toEqual({ stageSlug: null });
    }
  });

  it('el resto ve sólo lo publicado', async () => {
    for (const [query, role] of [[{ drafts: '1' }], [{ drafts: '1' }, 'COORDINATOR'], [{}, 'ADMIN']]) {
      await list(query, role);
      expect(where).toEqual({ published: true, stageSlug: null });
    }
  });
});
