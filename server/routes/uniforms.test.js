const express = require('express');
const cookieParser = require('cookie-parser');

process.env.JWT_SECRET = 'x'.repeat(40);

const { signAccessToken } = require('../utils/tokens');
const { publicIdOf, numericIds } = require('../testing/publicIds');

const IDS = { ADMIN: 1, EDITOR: 2, COORDINATOR: 3, UNIFORMS: 4, MEMBER: 10 };
const users = Object.entries(IDS).map(([role, id]) => ({
  id,
  publicId: publicIdOf(id),
  role,
  name: `Persona ${role}`,
  email: `u${id}@example.com`,
  stageSlug: role === 'COORDINATOR' ? 'soles' : null,
  tokenVersion: 0,
}));

let row;
const withAuthor = () =>
  row && { ...row, actualizadoPor: users.find((u) => u.id === row.updatedById) ?? null };
const ajustesUniformes = {
  findUnique: vi.fn(async () => withAuthor()),
  upsert: vi.fn(async ({ create, update }) => {
    row = { ...(row ? { ...row, ...update } : create), updatedAt: new Date('2026-12-27T15:00:00Z') };
    return withAuthor();
  }),
};
globalThis.__batallonPrisma = {
  usuario: { findUnique: async ({ where }) => users.find((u) => u.publicId === where.publicId) ?? null },
  jtiAccesoRevocado: { findUnique: async () => null },
  ajustesUniformes,
};

let server;
let base;
let logs;

async function call(method, path, role, body) {
  const id = IDS[role];
  const res = await fetch(`${base}/api/uniforms${path}`, {
    method,
    headers: {
      ...(body && { 'Content-Type': 'application/json' }),
      ...(role && {
        Cookie: `b11_access=${signAccessToken({ publicId: publicIdOf(id), tokenVersion: 0 }, `j${id}`)}`,
      }),
    },
    body: body && JSON.stringify(body),
  });
  const data = await res.json();
  expect(numericIds(data)).toEqual([]);
  return { status: res.status, body: data };
}
const save = (body, role = 'UNIFORMS') => call('PUT', '/settings', role, body);

beforeAll(async () => {
  const app = express();
  app.use(cookieParser(), express.json());
  app.use('/api/uniforms', require('./uniforms'));
  app.use(require('../middleware/errorHandler'));
  await new Promise((r) => (server = app.listen(0, '127.0.0.1', r)));
  base = `http://127.0.0.1:${server.address().port}`;
});
afterAll(() => server.close());
beforeEach(() => {
  row = null;
  logs = [];
  vi.clearAllMocks();
  vi.spyOn(console, 'log').mockImplementation((line) => logs.push(line));
});

test('empieza deshabilitada, sin texto ni fechas', async () => {
  expect((await call('GET', '', 'MEMBER')).body).toEqual({ enabled: false, text: null });
  expect((await call('GET', '/settings', 'UNIFORMS')).body).toEqual({
    enabled: false,
    text: '',
    updatedAt: null,
    updatedBy: null,
  });
});

test('el borrador no llega a las familias hasta que se habilita', async () => {
  expect((await save({ enabled: false, text: 'Borrador secreto' })).status).toBe(200);
  expect((await call('GET', '', 'MEMBER')).body).toEqual({ enabled: false, text: null });
  expect((await call('GET', '/settings', 'ADMIN')).body.text).toBe('Borrador secreto');

  await save({ enabled: true, text: 'Remera: $1' });
  expect((await call('GET', '', 'MEMBER')).body).toEqual({ enabled: true, text: 'Remera: $1' });

  await save({ enabled: false, text: 'Remera: $1' });
  expect((await call('GET', '', 'MEMBER')).body).toEqual({ enabled: false, text: null });
});

test.each(['', '   ', '\n \t'])('no se habilita con el texto %j', async (text) => {
  const res = await save({ enabled: true, text });
  expect(res.status).toBe(400);
  expect(res.body.errors).toEqual([
    { field: 'text', message: 'Para habilitarla, primero escribí el texto.' },
  ]);
  expect(ajustesUniformes.upsert).not.toHaveBeenCalled();
  expect((await save({ enabled: false, text })).body.text).toBe('');
});

test('el HTML y los renglones se guardan como se escribieron', async () => {
  const text = '<b>Remera</b>\n<script>alert(1)</script>';
  await save({ enabled: true, text: `  ${text}  ` });
  expect((await call('GET', '', 'MEMBER')).body.text).toBe(text);
});

test('límite de largo y datos inválidos', async () => {
  expect((await save({ enabled: true, text: 'a'.repeat(1000) })).status).toBe(200);
  ajustesUniformes.upsert.mockClear();
  for (const body of [
    { enabled: true, text: 'a'.repeat(1001) },
    { enabled: true, text: 'nulo \u0000' },
    { enabled: 'true', text: 'hola' },
    { enabled: true },
    { text: 'hola' },
  ]) {
    expect((await save(body)).status).toBe(400);
  }
  expect(ajustesUniformes.upsert).not.toHaveBeenCalled();
});

test('dice quién y cuándo, y la auditoría no lleva el texto', async () => {
  const expected = { updatedAt: '2026-12-27T15:00:00.000Z', updatedBy: 'Persona UNIFORMS' };
  expect((await save({ enabled: true, text: 'Texto privado' })).body).toMatchObject(expected);
  expect(row).toMatchObject({ id: 1, updatedById: IDS.UNIFORMS });
  expect((await call('GET', '/settings', 'ADMIN')).body).toMatchObject(expected);
  expect((await save({ enabled: true, text: 'Otro' }, 'ADMIN')).body.updatedBy).toBe('Persona ADMIN');

  expect(logs).toHaveLength(2);
  expect(JSON.parse(logs[0])).toMatchObject({ action: 'uniforms.update', userId: IDS.UNIFORMS, enabled: true });
  expect(logs.join()).not.toContain('Texto privado');
});

test('cada rol ve solo lo suyo', async () => {
  const allowed = { '': ['MEMBER'], '/settings': ['UNIFORMS', 'ADMIN'] };
  for (const [method, path] of [['GET', ''], ['GET', '/settings'], ['PUT', '/settings']]) {
    const body = method === 'PUT' ? { enabled: true, text: 'hola' } : undefined;
    expect((await call(method, path, undefined, body)).status).toBe(401);
    for (const role of Object.keys(IDS)) {
      expect([role, (await call(method, path, role, body)).status]).toEqual([
        role,
        allowed[path].includes(role) ? 200 : 403,
      ]);
    }
  }
});
