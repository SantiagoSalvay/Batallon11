const express = require('express');
const cookieParser = require('cookie-parser');
const sharp = require('sharp');
const { mkdtempSync, readdirSync } = require('fs');
const os = require('os');
const path = require('path');

process.env.JWT_SECRET = 'x'.repeat(40);
process.env.UPLOAD_DIR = mkdtempSync(path.join(os.tmpdir(), 'b11-'));
process.env.UPLOAD_RATE_LIMIT_MAX = '1000';
delete process.env.BUCKET_NAME;

const { signAccessToken } = require('../utils/tokens');
const { publicIdOf, numericIds } = require('../testing/publicIds');

const USERS = {
  ADMIN: { id: 1, role: 'ADMIN', stageSlug: null },
  EDITOR: { id: 2, role: 'EDITOR', stageSlug: null },
  SOLES: { id: 3, role: 'COORDINATOR', stageSlug: 'soles' },
  BAQUEANOS: { id: 4, role: 'COORDINATOR', stageSlug: 'baqueanos' },
  NO_STAGE: { id: 5, role: 'COORDINATOR', stageSlug: null },
  MEMBER: { id: 6, role: 'MEMBER', stageSlug: null },
  UNIFORMS: { id: 7, role: 'UNIFORMS', stageSlug: null },
};

// Prisma en memoria: solo los filtros que usan estas rutas.
let tables;
let nextId;
const matches = (row, where = {}) =>
  Object.entries(where).every(([key, want]) => {
    if (key === 'publicacion') return false; // Nunca hay fotos de borradores.
    if (want?.in) return want.in.includes(row[key]);
    if (want?.notIn) return !want.notIn.includes(row[key]);
    if (want && typeof want === 'object') return row[key] !== want.not;
    return row[key] === want;
  });
const full = (row) =>
  row && { ...row, imagenes: tables.imagenPublicacion.filter((i) => i.publicacionId === row.id) };
function model(name) {
  const out = name === 'publicacion' ? full : (row) => row && { ...row };
  const find = async ({ where }) => out(tables[name].find((r) => matches(r, where))) ?? null;
  const create = async ({ data }) => {
    const id = nextId++;
    // Como la base: completa el número interno y el identificador público.
    const row = { id, publicId: publicIdOf(id), createdAt: new Date(), ...data };
    tables[name].push(row);
    return out(row);
  };
  const deleteMany = async ({ where }) => {
    tables[name] = tables[name].filter((r) => !matches(r, where));
  };
  return {
    findUnique: vi.fn(find),
    findFirst: vi.fn(find),
    findMany: vi.fn(async ({ where }) => tables[name].filter((r) => matches(r, where)).map(out)),
    count: vi.fn(async ({ where }) => tables[name].filter((r) => matches(r, where)).length),
    create: vi.fn(create),
    createMany: vi.fn(async ({ data }) => {
      for (const row of data) await create({ data: row });
    }),
    update: vi.fn(async ({ where, data }) =>
      out(Object.assign(tables[name].find((r) => matches(r, where)), data))
    ),
    delete: vi.fn(deleteMany),
    deleteMany: vi.fn(deleteMany),
  };
}
const NAMES = ['publicacion', 'imagenPublicacion', 'imagenGaleria', 'imagenGaleriaEtapa', 'evento'];
const models = Object.fromEntries(NAMES.map((name) => [name, model(name)]));
globalThis.__batallonPrisma = {
  ...models,
  $transaction: (operations) => Promise.all(operations),
  jtiAccesoRevocado: { findUnique: async () => null },
  usuario: {
    findUnique: async ({ where }) => {
      const user = Object.values(USERS).find((u) => publicIdOf(u.id) === where.publicId);
      return { ...user, publicId: where.publicId, tokenVersion: 0 };
    },
  },
};

const post = { title: 'Título', content: 'Contenido' };
const RESOURCES = [
  { name: 'posts', table: 'publicacion', body: post, change: { title: 'Otro' }, missing: 'Post no encontrado' },
  {
    name: 'stage-posts',
    table: 'publicacion',
    body: { ...post, stageSlug: 'soles' },
    change: { title: 'Otro' },
    missing: 'Post no encontrado',
  },
  { name: 'gallery', table: 'imagenGaleria', body: { caption: 'Foto' }, change: { caption: 'Otra' }, missing: 'Imagen no encontrada' },
  {
    name: 'stage-gallery',
    table: 'imagenGaleriaEtapa',
    body: { caption: 'Foto', stageSlug: 'soles' },
    change: { caption: 'Otra' },
    missing: 'Imagen no encontrada',
  },
  {
    name: 'events',
    table: 'evento',
    body: { title: 'Campamento', description: 'Detalle', date: '2026-10-10T10:00:00Z' },
    change: { title: 'Otro' },
    missing: 'Evento no encontrado',
  },
];
const isStage = ({ name }) => name.startsWith('stage-');

let server;
let base;
let photo;

/** Con `body` va un formulario, como el panel. */
async function call(method, url, who, body, withPhoto = false) {
  let form;
  if (body) {
    form = new FormData();
    for (const [key, value] of Object.entries(body)) form.append(key, value);
    if (withPhoto) form.append('image', new Blob([photo], { type: 'image/png' }), 'foto.png');
  }
  const id = USERS[who]?.id;
  const res = await fetch(`${base}/api/${url}`, {
    method,
    headers: id && {
      Cookie: `b11_access=${signAccessToken({ publicId: publicIdOf(id), tokenVersion: 0 }, `j${id}`)}`,
    },
    body: form,
  });
  const json = await res.json();
  expect(numericIds(json)).toEqual([]);
  expect(JSON.stringify(json)).not.toMatch(/publicacionId|publicId/);
  return { status: res.status, body: json };
}
const storedFiles = () => readdirSync(process.env.UPLOAD_DIR).sort();
const create = async ({ name, body }, who = 'ADMIN') => (await call('POST', name, who, body, true)).body;

beforeAll(async () => {
  photo = await sharp({ create: { width: 8, height: 8, channels: 3, background: '#123' } }).png().toBuffer();
  const app = express();
  app.use(cookieParser(), express.json());
  app.use('/api/posts', require('./posts'));
  app.use('/api/stage-posts', require('./stagePosts'));
  app.use('/api/gallery', require('./gallery'));
  app.use('/api/stage-gallery', require('./stageGallery'));
  app.use('/api/events', require('./events'));
  app.use('/api/stages', require('./stages'));
  app.use(require('../middleware/errorHandler'));
  await new Promise((r) => (server = app.listen(0, '127.0.0.1', r)));
  base = `http://127.0.0.1:${server.address().port}`;
});
afterAll(() => server.close());
beforeEach(() => {
  tables = Object.fromEntries(NAMES.map((name) => [name, []]));
  nextId = 100;
  for (const m of ['log', 'error']) vi.spyOn(console, m).mockImplementation(() => {});
  vi.clearAllMocks();
});

describe.each(RESOURCES)('/api/$name', (resource) => {
  const { name, table, body, change, missing } = resource;
  const notFound = [404, { message: missing }];

  test('crear, listar, editar y borrar por identificador público', async () => {
    const created = await call('POST', name, 'EDITOR', body, true);
    expect(created.status).toBe(201);
    const { id } = created.body;
    expect(id).toBe(tables[table][0].publicId);
    expect(created.body.imageUrl).toMatch(/^\/uploads\/.+\.webp$/);

    const list = await call('GET', isStage(resource) ? `${name}?stageSlug=soles` : name, 'EDITOR');
    expect(list.body.map((item) => item.id)).toEqual([id]);

    for (const withPhoto of [false, true]) {
      const edited = await call('PUT', `${name}/${id}`, 'EDITOR', change, withPhoto);
      expect(edited.status).toBe(200);
      expect(edited.body).toMatchObject({ ...change, id });
    }

    const other = await create(resource);
    expect(await call('DELETE', `${name}/${id}`, 'EDITOR')).toEqual({ status: 200, body: { ok: true } });
    expect(tables[table].map((row) => row.publicId)).toEqual([other.id]);
  });

  test('un número viejo o un texto es 404 sin ir a la base; un UUID que no existe, el mismo 404', async () => {
    await create(resource);
    const methods = [['PUT', change], ['DELETE']];
    if (name === 'posts' || name === 'events') methods.push(['GET']);
    vi.clearAllMocks();
    for (const id of [String(tables[table][0].id), 'abc']) {
      for (const [method, data] of methods) {
        const res = await call(method, `${name}/${id}`, 'ADMIN', data);
        expect([res.status, res.body]).toEqual(notFound);
      }
    }
    for (const fn of NAMES.flatMap((n) => Object.values(models[n]))) expect(fn).not.toHaveBeenCalled();
    for (const [method, data] of methods) {
      const res = await call(method, `${name}/${publicIdOf(999)}`, 'ADMIN', data);
      expect([res.status, res.body]).toEqual(notFound);
    }
  });

  test('sin permiso no cambia nada aunque se conozca el identificador', async () => {
    const { id } = await create(resource);
    const before = structuredClone(tables);
    const rejected = ['MEMBER', 'UNIFORMS', 'NO_STAGE', ...(isStage(resource) ? [] : ['SOLES'])];
    for (const [who, status] of [[undefined, 401], ...rejected.map((r) => [r, 403])]) {
      expect((await call('POST', name, who, body)).status).toBe(status);
      expect((await call('PUT', `${name}/${id}`, who, change)).status).toBe(status);
      expect((await call('DELETE', `${name}/${id}`, who)).status).toBe(status);
    }
    expect(tables).toEqual(before);
  });

  test('una foto que no se va a usar no queda guardada, y la que ya estaba no se toca', async () => {
    const { id } = await create(resource);
    const before = [storedFiles(), structuredClone(tables)];
    expect(before[0].length).toBeGreaterThan(0);
    const tooLong = Object.fromEntries(Object.keys(change).map((key) => [key, 'a'.repeat(501)]));
    const attempts = [
      ['PUT', `${name}/${publicIdOf(999)}`, 'ADMIN', change, 404],
      ['PUT', `${name}/${id}`, 'ADMIN', tooLong, 400],
      ['POST', name, 'ADMIN', { ...body, ...tooLong }, 400],
    ];
    if (isStage(resource)) {
      attempts.push(
        ['PUT', `${name}/${id}`, 'BAQUEANOS', change, 404],
        ['PUT', `${name}/${id}`, 'ADMIN', { stageSlug: 'no-existe' }, 400],
        ['POST', name, 'ADMIN', { ...body, stageSlug: 'no-existe' }, 400]
      );
    }
    for (const [method, url, who, data, status] of attempts) {
      expect((await call(method, url, who, data, true)).status).toBe(status);
      expect(storedFiles()).toEqual(before[0]);
    }
    expect(tables).toEqual(before[1]);
  });

  test.runIf(isStage(resource))('un coordinador: lo de su etapa sí, lo de otra es 404 como si no existiera', async () => {
    const { id } = await create(resource, 'SOLES');
    const before = structuredClone(tables);
    for (const [method, data] of [['PUT', change], ['DELETE']]) {
      const res = await call(method, `${name}/${id}`, 'BAQUEANOS', data);
      expect([res.status, res.body]).toEqual(notFound);
    }
    expect((await call('POST', name, 'BAQUEANOS', body)).status).toBe(403);
    expect(tables).toEqual(before);
    expect((await call('PUT', `${name}/${id}`, 'SOLES', change)).body.id).toBe(id);
    expect((await call('DELETE', `${name}/${id}`, 'SOLES')).status).toBe(200);
  });
});

test.each(['1e99', 'Infinity', '-1e99', '1.5', 'abc', ''])('limit y offset %s: enteros con tope', async (value) => {
  expect((await call('GET', `posts?limit=${value}&offset=${value}`)).status).toBe(200);
  const { take, skip } = models.publicacion.findMany.mock.calls[0][0];
  expect(Number.isInteger(take) && take >= 1 && take <= 100).toBe(true);
  expect(Number.isInteger(skip) && skip >= 0 && skip <= 100_000).toBe(true);
  expect((await call('GET', `stage-gallery/mixed?limit=${value}`)).status).toBe(200);
});

test('publicaciones de etapa: la lista del panel es solo de la propia, y una general no se toca por ahí', async () => {
  expect((await call('GET', 'stage-posts?stageSlug=soles', 'SOLES')).status).toBe(200);
  expect((await call('GET', 'stage-posts?stageSlug=soles', 'BAQUEANOS')).status).toBe(403);
  const { id } = await create(RESOURCES[0]);
  for (const who of ['ADMIN', 'SOLES']) {
    expect((await call('DELETE', `stage-posts/${id}`, who)).status).toBe(404);
  }
  expect((await call('DELETE', `stage-posts/${id}`, 'NO_STAGE')).status).toBe(403);
  expect(tables.publicacion).toHaveLength(1);
});

test('lo que ve el sitio lleva solo identificadores públicos', async () => {
  const { id: general } = await create(RESOURCES[0]);
  const { id } = await create(RESOURCES[1]);
  const { id: event } = await create(RESOURCES[4]);
  const photoId = tables.imagenGaleriaEtapa[0].publicId;

  expect((await call('GET', `posts/${general}`)).body.id).toBe(general);
  expect((await call('GET', `events/${event}`)).body.id).toBe(event);
  const stage = (await call('GET', 'stages/soles')).body;
  expect(stage.posts.map((p) => p.id)).toEqual([id]);
  expect(stage.gallery.map((p) => p.id)).toEqual([photoId]);
  expect((await call('GET', 'stages/soles/posts')).body.map((p) => p.id)).toEqual([id]);
  for (const url of ['stages/soles/gallery', 'stage-gallery?stageSlug=soles', 'stage-gallery/mixed']) {
    expect((await call('GET', url)).body.map((p) => p.id)).toEqual([photoId]);
  }
});
