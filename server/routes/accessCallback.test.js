const crypto = require('crypto');
const bcrypt = require('bcrypt');
const express = require('express');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');
const { generateSync } = require('otplib');
const { publicIdOf, numericIds } = require('../testing/publicIds');

process.env.JWT_SECRET = 'x'.repeat(40);
process.env.TOTP_ENCRYPTION_KEY = 'k'.repeat(40);
process.env.LOGIN_MAX_ATTEMPTS = '1000';

const PASSWORD = 'Clave-Inventada-77';
const SECRET = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';
const passwordHash = bcrypt.hashSync(PASSWORD, 4);
const ROLES = ['ADMIN', 'EDITOR', 'COORDINATOR', 'MEMBER', 'UNIFORMS'];

let used;
let totpUsed;
const users = [...ROLES, 'MFA'].map((role, i) => ({
  id: i + 1,
  publicId: publicIdOf(i + 1),
  email: `${role.toLowerCase()}@example.com`,
  name: role,
  role: role === 'MFA' ? 'ADMIN' : role,
  stageSlug: role === 'COORDINATOR' ? 'soles' : null,
  password: passwordHash,
  tokenVersion: 0,
  totpEnabled: role === 'MFA',
}));
const db = {
  usuario: {
    findUnique: vi.fn(
      async ({ where }) => users.find((u) => Object.entries(where).every(([k, v]) => u[k] === v)) ?? null
    ),
  },
  sesionRefresco: { create: vi.fn(async () => {}) },
  codigoTotpUsado: {
    findFirst: async ({ where }) => totpUsed.find((c) => c.codeHash === where.codeHash) ?? null,
    create: async ({ data }) => totpUsed.push(data),
    deleteMany: async () => {},
  },
  jtiAccesoRevocado: {
    findUnique: vi.fn(async ({ where }) => (used.has(where.jti) ? where : null)),
    deleteMany: async () => {},
    create: async ({ data }) => {
      if (used.has(data.jti)) throw Object.assign(new Error('Unique constraint'), { code: 'P2002' });
      used.add(data.jti);
    },
  },
};
globalThis.__batallonPrisma = db;

const { requireCsrf } = require('../middleware/csrf');
const errorHandler = require('../middleware/errorHandler');
const { encrypt, decrypt } = require('../utils/cryptoAtRest');

users.at(-1).totpSecret = encrypt(SECRET);

const CSRF = 'c'.repeat(64);
let server;
let base;
let logs;

function send(path, body, { cookie = '', csrf = CSRF, from } = {}) {
  return fetch(`${base}/api/auth/${path}`, {
    method: body ? 'POST' : 'GET',
    headers: {
      'Content-Type': 'application/json',
      'X-Forwarded-For': from ?? `10.${[0, 0, 0].map(() => crypto.randomInt(250)).join('.')}`,
      'X-CSRF-Token': csrf,
      Cookie: `b11_csrf=${CSRF}; ${cookie}`,
    },
    body: body && JSON.stringify(body),
  });
}
const cookiesOf = (res) => res.headers.getSetCookie();

async function open(to) {
  const res = await send('callback', { to });
  const [line] = cookiesOf(res);
  const cookie = line.split(';')[0];
  const saved = JSON.parse(decrypt(cookie.slice(cookie.indexOf('=') + 1)));
  return { ...(await res.json()), line, cookie, saved };
}
const login = ({ callback, cookie }, role = 'MEMBER', more = {}) =>
  send('login', { email: `${role.toLowerCase()}@example.com`, password: PASSWORD, callback, ...more }, { cookie });

async function expectInvalid(res) {
  expect(res.status).toBe(409);
  expect(await res.json()).toEqual({
    code: 'CALLBACK_INVALID',
    message: 'Pasó mucho tiempo desde que abriste esta página. Recargala y probá de nuevo.',
  });
}

beforeAll(async () => {
  const app = express();
  app.set('trust proxy', 1);
  app.use(cookieParser(), express.json());
  app.use('/api', requireCsrf);
  app.use('/api/auth', require('./auth'));
  app.use(errorHandler);
  await new Promise((r) => (server = app.listen(0, '127.0.0.1', r)));
  base = `http://127.0.0.1:${server.address().port}`;
});
afterAll(() => server.close());
beforeEach(() => {
  used = new Set();
  totpUsed = [];
  logs = [];
  for (const m of ['log', 'warn', 'error']) {
    vi.spyOn(console, m).mockImplementation((...args) => logs.push(require('util').inspect(args)));
  }
  vi.clearAllMocks();
});
afterEach(() => vi.useRealTimers());

test('entrega 32 bytes al azar y una cookie Strict que no se puede leer, también en desarrollo', async () => {
  const { callback, line, cookie } = await open('/mi-familia');
  expect(Buffer.from(callback, 'base64url')).toHaveLength(32);
  expect(line).toMatch(/^b11_callback=.*Max-Age=1800; Path=\/api\/auth; .*HttpOnly; SameSite=Strict/);
  expect(cookie).not.toContain(callback);
  expect((await open()).callback).not.toBe(callback);
});

// cookie-parser convierte en objeto lo que empieza con "j:".
test.each(['j:{"a":1}', 'j:{"toString":1,"valueOf":1}', 'j:[1]'])(
  'una cookie %s vale como si no estuviera',
  async (value) => {
    const bad = (name) => ({ cookie: `${name}=${encodeURIComponent(value)}` });
    expect((await send('refresh', {}, bad('b11_refresh'))).status).toBe(401);
    expect((await send('me', undefined, bad('b11_access'))).status).toBe(401);
    expect((await send('logout', {}, bad('b11_refresh'))).status).toBeLessThan(500);
    await expectInvalid(await login({ callback: 'x', ...bad('b11_callback') }));
    const google = await fetch(`${base}/api/auth/google/callback?state=x&code=x`, {
      headers: { Cookie: bad('b11_google').cookie },
      redirect: 'manual',
    });
    expect(google.status).toBeLessThan(500);

    const csrf = await fetch(`${base}/api/auth/callback`, {
      method: 'POST',
      headers: { Cookie: bad('b11_csrf').cookie, 'X-CSRF-Token': '[object Object]' },
    });
    expect(csrf.status).toBe(403);
  }
);

test('exige CSRF y tiene su propio límite de pedidos', async () => {
  expect((await send('callback', {}, { csrf: 'x' })).status).toBe(403);
  const from = '10.250.250.250';
  for (let i = 0; i < 60; i += 1) expect((await send('callback', {}, { from })).status).toBe(200);
  expect((await send('callback', {}, { from })).status).toBe(429);
});

test.each([
  'https://malo.example.com',
  'https:/mi-familia',
  'https:mi-familia',
  '//malo.example.com',
  '//mi-familia',
  '/\\malo.example.com',
  '\\mi-familia',
  '/mi-familia@malo.example.com',
  '/%2Fmalo.example.com',
  '/mi%2Dfamilia',
  '%2Fmi-familia',
  '/mi-familia?a=1',
  '/mi-familia#a',
  '/mi-familia/',
  '/mi-familia/../admin',
  '/MI-FAMILIA',
  ' /mi-familia',
  '/\t/malo.example.com',
  'javascript:alert(1)',
  '/galeria',
  '/constructor',
  '',
  'x'.repeat(5000),
  ['/mi-familia'],
  { a: 1 },
  7,
  null,
])('el destino %j se guarda como null, sin error', async (to) => {
  const opened = await open(to);
  expect(opened.saved.to).toBeNull();
  const res = await login(opened);
  expect((await res.json()).redirectTo).toBe('/mi-familia');
});

describe('destino por rol', () => {
  const HOME = {
    ADMIN: '/admin',
    EDITOR: '/admin',
    COORDINATOR: '/admin',
    MEMBER: '/mi-familia',
    UNIFORMS: '/admin/uniformes',
  };
  const ALLOWED = {
    '/mi-familia': ['MEMBER'],
    '/mi-familia/mis-datos': ['MEMBER'],
    '/mi-familia/uniformes': ['MEMBER'],
    '/mi-familia/campamentos': ['MEMBER'],
    '/admin': ['ADMIN', 'EDITOR', 'COORDINATOR'],
    '/admin/publicaciones': ['ADMIN', 'EDITOR'],
    '/admin/publicaciones-etapa': ['ADMIN', 'EDITOR', 'COORDINATOR'],
    '/admin/galeria': ['ADMIN', 'EDITOR'],
    '/admin/galeria-etapa': ['ADMIN', 'EDITOR', 'COORDINATOR'],
    '/admin/eventos': ['ADMIN', 'EDITOR'],
    '/admin/registrados': ['ADMIN'],
    '/admin/verificar': ['ADMIN'],
    '/admin/chicos': ['ADMIN', 'COORDINATOR'],
    '/admin/asistencia': ['ADMIN', 'COORDINATOR'],
    '/admin/uniformes': ['ADMIN', 'UNIFORMS'],
  };

  test.each(ROLES)('%s va a lo que pidió solo si puede verlo', async (role) => {
    for (const [to, roles] of Object.entries(ALLOWED)) {
      const res = await login(await open(to), role);
      const body = await res.json();
      expect(numericIds(body)).toEqual([]);
      expect([to, body.redirectTo]).toEqual([to, roles.includes(role) ? to : HOME[role]]);
    }
    expect((await (await login(await open(), role)).json()).redirectTo).toBe(HOME[role]);
  });
});

test('sirve una sola vez, y al usarlo se borra la cookie', async () => {
  const opened = await open();
  const first = await login(opened);
  expect(first.status).toBe(200);
  expect(cookiesOf(first)).toContainEqual(expect.stringMatching(/^b11_callback=;.*Expires=Thu, 01 Jan 1970/));
  const second = await login(opened);
  await expectInvalid(second);
  expect(cookiesOf(second)).toEqual([]);
});

test('dos pedidos a la vez: se inicia una sola sesión', async () => {
  const opened = await open();
  // Los dos pasan el primer control: decide la escritura.
  db.jtiAccesoRevocado.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(null);
  const both = await Promise.all([login(opened), login(opened)]);
  expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
  await expectInvalid(both.find((r) => r.status === 409));
  expect(db.sesionRefresco.create).toHaveBeenCalledTimes(1);
});

test('vencido, inventado, de otra pestaña o con la cookie cambiada: 409 sin mirar la cuenta', async () => {
  const opened = await open('/mi-familia');
  const { callback, cookie, saved } = opened;
  const seal = (data) => `b11_callback=${encrypt(JSON.stringify(data))}`;
  const cases = [
    { callback: undefined, cookie },
    { callback: '', cookie },
    { callback: crypto.randomBytes(32).toString('base64url'), cookie },
    { callback: 'x'.repeat(5000), cookie },
    { callback: { a: 1 }, cookie },
    { callback: (await open()).callback, cookie },
    { callback, cookie: '' },
    { callback, cookie: `${cookie.slice(0, -4)}AAAA` },
    { callback, cookie: `b11_callback=${encodeURIComponent(JSON.stringify(saved))}` },
    { callback, cookie: seal({ ...saved, expiresAt: Date.now() - 1 }) },
    { callback, cookie: seal({ ...saved, name: 'b11_google' }) },
  ];
  for (const item of cases) {
    await expectInvalid(await login(item));
    await expectInvalid(await login(item, 'nadie'));
  }
  expect(db.usuario.findUnique).not.toHaveBeenCalled();
  expect((await login(opened)).status).toBe(200);
});

test('a los 30 minutos vence', async () => {
  const opened = await open();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(Date.now() + 30 * 60 * 1000 + 1);
  await expectInvalid(await login(opened));
});

test('equivocarse la contraseña o que falte el código no lo consume', async () => {
  const opened = await open('/admin/eventos');
  expect((await login(opened, 'MFA', { password: 'otra' })).status).toBe(401);
  const pending = await login(opened, 'MFA');
  expect(pending.status).toBe(401);
  expect((await pending.json()).code).toBe('MFA_REQUIRED');
  expect((await login(opened, 'MFA', { totpCode: '000000' })).status).toBe(401);
  expect(used.size).toBe(0);
  const res = await login(opened, 'MFA', { totpCode: generateSync({ secret: SECRET }) });
  expect(res.status).toBe(200);
  expect((await res.json()).redirectTo).toBe('/admin/eventos');
});

test('el identificador no aparece en los logs', async () => {
  const opened = await open();
  await login(opened, 'MEMBER', { password: 'otra' });
  await login(opened);
  await login(opened);
  const broken = await open();
  db.sesionRefresco.create.mockRejectedValueOnce(new Error('falla'));
  expect((await login(broken)).status).toBe(500);
  const out = logs.join('\n');
  expect(out).toContain('auth.login.success');
  expect(out).toContain('auth.login.failed');
  expect(out).not.toContain(opened.callback);
  expect(out).not.toContain(broken.callback);
  expect(out).not.toContain('acceso:');
});

test('la sesión lleva el identificador público; una vieja con el número da 401', async () => {
  const res = await login(await open());
  const cookie = cookiesOf(res).find((c) => c.startsWith('b11_access=')).split(';')[0];
  const me = await send('me', null, { cookie });
  expect(await me.json()).toEqual({
    user: { id: publicIdOf(4), email: 'member@example.com', name: 'MEMBER', role: 'MEMBER', stageSlug: null },
  });
  db.usuario.findUnique.mockClear();
  // Como la firmaba la versión anterior.
  const { iss, aud } = jwt.decode(cookie.split('=')[1]);
  const old = jwt.sign({ sub: 4, jti: 'viejo', tv: 0, iss, aud }, process.env.JWT_SECRET, { expiresIn: '15m' });
  expect((await send('me', null, { cookie: `b11_access=${old}` })).status).toBe(401);
  expect(db.usuario.findUnique).not.toHaveBeenCalled();
});
