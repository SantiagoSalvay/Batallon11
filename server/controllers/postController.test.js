let where;
globalThis.__batallonPrisma = {
  publicacion: { findMany: async (args) => ((where = args.where), []) },
};
const { listPosts } = require('./postController');

async function list(query, role) {
  where = undefined;
  const out = { status: 200 };
  const res = {
    set: (k, v) => (out[k] = v),
    status: (code) => ((out.status = code), res),
    json() {},
  };
  await listPosts({ query, user: role && { role } }, res, (err) => {
    throw err;
  });
  return out;
}

describe('listPosts', () => {
  it('el sitio ve lo publicado, general y de todas las etapas', async () => {
    await list({});
    expect(where).toEqual({ published: true });
  });

  it('el panel ve sólo las generales, con borradores y sin guardarlas en el CDN', async () => {
    for (const role of ['ADMIN', 'EDITOR']) {
      expect(await list({ drafts: '1' }, role)).toEqual({ status: 200, 'Cache-Control': 'no-store' });
      expect(where).toEqual({ stageSlug: null });
    }
  });

  it('nadie más puede pedir borradores', async () => {
    for (const [role, status] of [[undefined, 401], ['COORDINATOR', 403]]) {
      expect(await list({ drafts: '1' }, role)).toEqual({ status, 'Cache-Control': 'no-store' });
      expect(where).toBeUndefined();
    }
  });
});
