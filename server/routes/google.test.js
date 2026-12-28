const crypto = require('crypto');
const bcrypt = require('bcrypt');
const express = require('express');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = 'x'.repeat(40);
process.env.TOTP_ENCRYPTION_KEY = 'k'.repeat(40);
process.env.CLIENT_URL = 'https://sitio.example.com/,https://otro.example.com';

const { publicIdOf } = require('../testing/publicIds');

let users;
let used;
const uniqueError = () => Object.assign(new Error('Unique constraint'), { code: 'P2002' });
const matches = (row, where) => Object.entries(where).every(([k, v]) => (row[k] ?? null) === v);
globalThis.__batallonPrisma = {
  usuario: {
    findUnique: vi.fn(async ({ where }) => users.find((u) => matches(u, where)) ?? null),
    create: vi.fn(async ({ data }) => {
      if (users.some((u) => u.email === data.email || u.googleSub === data.googleSub)) throw uniqueError();
      const id = 100 + users.length;
      const user = { id, publicId: publicIdOf(id), tokenVersion: 0, totpEnabled: false, ...data };
      users.push(user);
      return user;
    }),
    updateMany: vi.fn(async ({ where, data }) => {
      const rows = users.filter((u) => matches(u, where));
      if (rows.length && users.some((u) => u.googleSub === data.googleSub)) throw uniqueError();
      rows.forEach((u) => Object.assign(u, data));
      return { count: rows.length };
    }),
  },
  sesionRefresco: { create: vi.fn(async () => {}), deleteMany: async () => {} },
  jtiAccesoRevocado: {
    findUnique: async ({ where }) => (used.has(where.jti) ? where : null),
    deleteMany: async () => {},
    create: async ({ data }) => {
      if (used.has(data.jti)) throw uniqueError();
      used.add(data.jti);
    },
  },
};
const db = globalThis.__batallonPrisma;

const { requireCsrf } = require('../middleware/csrf');
const errorHandler = require('../middleware/errorHandler');
const { signAccessToken, verifyAccessToken } = require('../utils/tokens');
const { encrypt, decrypt } = require('../utils/cryptoAtRest');
const legal = require('../../shared/legal.json');

const CSRF = 'c'.repeat(64);
const keyPair = () => crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const googleKey = keyPair();
const otherKey = keyPair();

const member = { id: 1, publicId: publicIdOf(1), email: 'ana@example.com', name: 'Ana', role: 'MEMBER', tokenVersion: 0, totpEnabled: false, googleSub: null };
const other = { ...member, id: 2, publicId: publicIdOf(2), email: 'otra@example.com' };
const admin = { ...member, id: 3, publicId: publicIdOf(3), email: 'jefa@example.com', role: 'ADMIN' };
const uniforms = { ...member, id: 4, publicId: publicIdOf(4), email: 'ropa@example.com', role: 'UNIFORMS' };

let server;
let base;
let logs;
let google;
let tokenRequest;
const realFetch = globalThis.fetch;

/** Google de mentira: responde el canje del código y publica su clave. */
async function fakeGoogle(url, options) {
  if (url === 'https://oauth2.googleapis.com/token') {
    tokenRequest = Object.fromEntries(options.body);
    if (google.status) return new Response('{}', { status: google.status });
    const claims = {
      iss: 'https://accounts.google.com',
      aud: 'cliente-de-prueba',
      exp: Math.floor(Date.now() / 1000) + 3600,
      sub: 'google-123',
      email: 'Lucia@Example.com',
      email_verified: true,
      given_name: 'Lucía',
      family_name: 'Pérez',
      nonce: google.nonce,
      ...google.claims,
    };
    const idToken = jwt.sign(JSON.parse(JSON.stringify(claims)), google.key.privateKey, {
      algorithm: 'RS256',
      keyid: 'k1',
    });
    return Response.json({ id_token: idToken, access_token: 'token-de-google' });
  }
  if (url === 'https://www.googleapis.com/oauth2/v3/certs') {
    return Response.json({ keys: [{ ...googleKey.publicKey.export({ format: 'jwk' }), kid: 'k1' }] });
  }
  return realFetch(url, options);
}

/** Navegador mínimo: guarda las cookies y manda las Strict solo si el pedido sale del sitio. */
function browser(user) {
  const jar = new Map([['b11_csrf', { value: CSRF, strict: true }]]);
  if (user) jar.set('b11_access', { value: signAccessToken(user, 'jti'), strict: true });
  const send = async (path, { fromGoogle = false, body } = {}) => {
    const cookies = [...jar].filter(([, c]) => !(fromGoogle && c.strict));
    const res = await fetch(`${base}/api/auth${path}`, {
      method: body ? 'POST' : 'GET',
      redirect: 'manual',
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-For': `10.0.${crypto.randomInt(250)}.${crypto.randomInt(250)}`,
        'X-CSRF-Token': CSRF,
        Cookie: cookies.map(([name, c]) => `${name}=${c.value}`).join('; '),
      },
      body: body && JSON.stringify(body),
    });
    for (const line of res.headers.getSetCookie()) {
      const [, name, value] = line.match(/^([^=]+)=([^;]*)/);
      if (value) jar.set(name, { value, strict: /SameSite=Strict/i.test(line), line });
      else jar.delete(name);
    }
    return res;
  };
  return {
    jar,
    send,
    async open(to) {
      const res = await send('/callback', { body: { to } });
      return (await res.json()).callback;
    },
    async start(intent = 'login', callback) {
      const res = await send('/google/start', { body: { intent, callback } });
      const query = new URL((await res.json()).url).searchParams;
      google.nonce = query.get('nonce');
      return query;
    },
    async back(query) {
      const res = await send(`/google/callback?${new URLSearchParams(query)}`, { fromGoogle: true });
      expect(res.status).toBe(303);
      return res.headers.get('location');
    },
    async run(intent, callback) {
      const query = await this.start(intent, callback);
      return this.back({ state: query.get('state'), code: 'codigo' });
    },
  };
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
  process.env.NODE_ENV = 'production';
  process.env.GOOGLE_CLIENT_ID = 'cliente-de-prueba';
  process.env.GOOGLE_CLIENT_SECRET = 'secreto-de-prueba';
  legal.registroAbierto = true;
  google = { claims: {}, key: googleKey };
  tokenRequest = null;
  used = new Set();
  users = [member, other, admin, uniforms].map((u) => ({ ...u }));
  logs = [];
  vi.stubGlobal('fetch', fakeGoogle);
  for (const m of ['log', 'warn', 'error']) {
    vi.spyOn(console, m).mockImplementation((...args) => logs.push(require('util').inspect(args)));
  }
  vi.clearAllMocks();
});
afterEach(() => {
  process.env.NODE_ENV = 'test';
  legal.registroAbierto = false;
  vi.unstubAllGlobals();
});

test('sin alguna de las claves queda apagado y no rompe nada', async () => {
  const b = browser();
  expect(await (await b.send('/google/status')).json()).toEqual({ enabled: true });
  delete process.env.GOOGLE_CLIENT_SECRET;
  expect(await (await b.send('/google/status')).json()).toEqual({ enabled: false });
  expect((await b.send('/google/start', { body: { intent: 'login' } })).status).toBe(404);
  expect(await b.back({ state: 'x', code: 'y' })).toBe('/iniciar-sesion?google=error');
});

test('start: pide lo mínimo, con PKCE, vuelta fija y una cookie temporal que no se puede leer', async () => {
  const b = browser();
  const query = await b.start();
  expect(Object.fromEntries(query)).toMatchObject({
    client_id: 'cliente-de-prueba',
    redirect_uri: 'https://sitio.example.com/api/auth/google/callback',
    response_type: 'code',
    scope: 'openid email profile',
    code_challenge_method: 'S256',
  });
  const { line, value } = b.jar.get('b11_google');
  expect(line).toMatch(/Max-Age=600; Path=\/api\/auth; .*HttpOnly; Secure; SameSite=Lax/);
  expect(value).not.toContain(query.get('state'));

  await b.back({ state: query.get('state'), code: 'codigo' });
  const challenge = crypto.createHash('sha256').update(tokenRequest.code_verifier).digest('base64url');
  expect(challenge).toBe(query.get('code_challenge'));
  expect(tokenRequest).toMatchObject({ code: 'codigo', redirect_uri: query.get('redirect_uri') });
});

test('start exige CSRF y un intent conocido', async () => {
  const b = browser();
  expect((await b.send('/google/start', { body: { intent: 'admin' } })).status).toBe(400);
  b.jar.delete('b11_csrf');
  expect((await b.send('/google/start', { body: { intent: 'login' } })).status).toBe(403);
});

test('ingreso: sesión Strict igual que la del login, sin datos personales en el log', async () => {
  users[0].googleSub = 'google-123';
  const b = browser();
  expect(await b.run()).toBe('/mi-familia');
  expect(verifyAccessToken(b.jar.get('b11_access').value).sub).toBe(publicIdOf(1));
  for (const name of ['b11_access', 'b11_refresh', 'b11_csrf']) {
    expect(b.jar.get(name).line).toContain('SameSite=Strict');
  }
  expect(b.jar.has('b11_google')).toBe(false);
  expect(db.sesionRefresco.create).toHaveBeenCalledTimes(1);
  expect((await b.send('/me')).status).toBe(200);
  const out = logs.join('\n');
  expect(out).toContain('auth.login.success');
  expect(out).not.toMatch(/luc[ií]a|p[ée]rez|google-123|codigo|token-de-google/i);
});

describe('no entra', () => {
  beforeEach(() => {
    users[0].googleSub = 'google-123';
  });
  const now = Math.floor(Date.now() / 1000);

  test.each([
    ['iss', { iss: 'https://malo.example.com' }],
    ['aud', { aud: 'otra-app' }],
    ['aud con varias', { aud: ['otra-app'] }],
    ['exp vencido', { exp: now - 3600 }],
    ['sin exp', { exp: undefined }],
    ['nonce', { nonce: 'otro' }],
    ['sin nonce', { nonce: undefined }],
    ['email sin verificar', { email_verified: false }],
    ['email sin dato de verificación', { email_verified: undefined }],
  ])('con %s inválido', async (_name, claims) => {
    google.claims = claims;
    const b = browser();
    expect(await b.run()).toBe('/iniciar-sesion?google=error');
    expect(b.jar.has('b11_access')).toBe(false);
  });

  test('con la firma de otra clave', async () => {
    google.key = otherKey;
    expect(await browser().run()).toBe('/iniciar-sesion?google=error');
  });

  test('si Google rechaza el código, y queda registrado por qué', async () => {
    google.status = 401;
    expect(await browser().run()).toBe('/iniciar-sesion?google=error');
    expect(logs.join()).toContain('http_401');
  });

  test('con un state ajeno, sin cookie o si la persona cancela', async () => {
    const attacker = await browser().start();
    const victim = browser();
    await victim.start();
    const stolen = { state: attacker.get('state'), code: 'codigo' };
    expect(await victim.back(stolen)).toBe('/iniciar-sesion?google=error');
    expect(await browser().back(stolen)).toBe('/iniciar-sesion?google=error');
    expect(await browser().back({})).toBe('/iniciar-sesion?google=error');
    expect(tokenRequest).toBeNull();

    const b = browser();
    const query = await b.start();
    expect(await b.back({ state: query.get('state'), error: 'access_denied' })).toBe('/iniciar-sesion?google=error');
  });

  test('dos veces con la misma cookie, aunque la hayan guardado', async () => {
    const b = browser();
    const query = await b.start();
    const saved = b.jar.get('b11_google');
    const params = { state: query.get('state'), code: 'codigo' };
    expect(await b.back(params)).toBe('/mi-familia');
    b.jar.set('b11_google', saved);
    expect(await b.back(params)).toBe('/iniciar-sesion?google=error');
  });
});

test('cuentas del equipo: rechazadas por sub, por email y por dominio', async () => {
  google.claims = { email: 'jefa@example.com' };
  expect(await browser().run()).toBe('/iniciar-sesion?google=equipo');
  google = { key: googleKey, claims: { email: 'soles@batallon11.com' } };
  expect(await browser().run()).toBe('/iniciar-sesion?google=equipo');
  users[2].googleSub = 'google-123';
  google = { key: googleKey, claims: {} };
  expect(await browser().run()).toBe('/iniciar-sesion?google=equipo');
  users[2].googleSub = null;
  Object.assign(users[0], { googleSub: 'google-123', totpEnabled: true });
  google = { key: googleKey, claims: {} };
  expect(await browser().run()).toBe('/iniciar-sesion?google=equipo');
  expect(db.sesionRefresco.create).not.toHaveBeenCalled();
});

test('el encargado de uniformes no entra con Google', async () => {
  google.claims = { email: 'ropa@example.com' };
  expect(await browser().run()).toBe('/iniciar-sesion?google=equipo');
  google = { key: googleKey, claims: { email: 'uniformes@batallon11.com' } };
  expect(await browser().run()).toBe('/iniciar-sesion?google=equipo');
  users[3].googleSub = 'google-123';
  google = { key: googleKey, claims: {} };
  const b = browser();
  expect(await b.run('login', await b.open('/admin/uniformes'))).toBe('/iniciar-sesion?google=equipo');
  expect(db.sesionRefresco.create).not.toHaveBeenCalled();
});

describe('vuelve a la página que se quería abrir', () => {
  test.each([
    ['/mi-familia/uniformes', '/mi-familia/uniformes'],
    ['/admin/registrados', '/mi-familia'],
    ['//malo.example.com', '/mi-familia'],
  ])('%s termina en %s', async (to, expected) => {
    users[0].googleSub = 'google-123';
    const b = browser();
    const callback = await b.open(to);
    expect(await b.run('login', callback)).toBe(expected);
    expect(logs.join('\n')).not.toContain(callback);
  });

  test('también en una cuenta nueva, y no con el identificador de otro navegador', async () => {
    const b = browser();
    expect(await b.run('login', await b.open('/mi-familia/campamentos'))).toBe('/mi-familia/campamentos');
    const c = browser();
    await c.open('/mi-familia/campamentos');
    expect(await c.run('login', await browser().open('/mi-familia/campamentos'))).toBe('/mi-familia');
  });

  test('vincular no cambia: vuelve a Mi familia con el aviso', async () => {
    const b = browser(users[0]);
    expect(await b.run('link', await b.open('/mi-familia/uniformes'))).toBe('/mi-familia?google=vinculada');
  });
});

test('email que ya tiene cuenta: no se une ni se entra', async () => {
  google.claims = { email: 'Ana@Example.com' };
  const b = browser();
  expect(await b.run()).toBe('/iniciar-sesion?google=cuenta-existente');
  expect(users[0].googleSub).toBeNull();
  expect(b.jar.has('b11_access')).toBe(false);
});

test('registro cerrado: no crea cuentas, pero quien ya tiene la suya entra', async () => {
  legal.registroAbierto = false;
  expect(await browser().run()).toBe('/iniciar-sesion?google=cerrado');
  expect(db.usuario.create).not.toHaveBeenCalled();
  users[0].googleSub = 'google-123';
  expect(await browser().run()).toBe('/mi-familia');
});

describe('cuenta nueva', () => {
  test('se crea sola y entra enseguida; la segunda vez no se repite', async () => {
    const b = browser();
    expect(await b.run()).toBe('/mi-familia');
    const { data } = db.usuario.create.mock.calls[0][0];
    expect(data).toEqual({
      email: 'lucia@example.com',
      googleSub: 'google-123',
      name: 'Lucía',
      role: 'MEMBER',
      password: expect.stringMatching(/^\$2b\$10\$/),
    });
    expect((await b.send('/me')).status).toBe(200);
    expect(b.jar.get('b11_access').line).toContain('SameSite=Strict');

    expect(await browser().run()).toBe('/mi-familia');
    expect(db.usuario.create).toHaveBeenCalledTimes(1);
    expect(logs.join('\n')).not.toMatch(/luc[ií]a|google-123/i);
  });

  test('si alguien usó ese email en el mismo momento, no entra', async () => {
    db.usuario.create.mockRejectedValueOnce(uniqueError());
    const b = browser();
    expect(await b.run()).toBe('/iniciar-sesion?google=error');
    expect(b.jar.has('b11_access')).toBe(false);
  });
});

describe('vincular', () => {
  test('sin sesión 401, y el equipo o una cuenta con TOTP 403', async () => {
    const start = (user) => browser(user).send('/google/start', { body: { intent: 'link' } });
    expect((await start()).status).toBe(401);
    expect((await start(users[2])).status).toBe(403);
    users[0].totpEnabled = true;
    expect((await start(users[0])).status).toBe(403);
  });

  test('ata el Google a quien lo inició, aunque la sesión no viaje, y después puede entrar', async () => {
    expect(await browser(users[0]).run('link')).toBe('/mi-familia?google=vinculada');
    expect(users[0].googleSub).toBe('google-123');
    google = { key: googleKey, claims: {} };
    expect(await browser().run()).toBe('/mi-familia');
  });

  test('ese Google ya es de otra cuenta', async () => {
    users[1].googleSub = 'google-123';
    expect(await browser(users[0]).run('link')).toBe('/mi-familia?google=en-uso');
    expect(users[0].googleSub).toBeNull();
  });

  test('no cambia un Google ya vinculado ni acepta el de una cuenta del equipo', async () => {
    users[0].googleSub = 'google-anterior';
    expect(await browser(users[0]).run('link')).toBe('/mi-familia?google=error');
    expect(users[0].googleSub).toBe('google-anterior');
    google = { key: googleKey, claims: { email: 'jefa@example.com' } };
    expect(await browser(users[1]).run('link')).toBe('/mi-familia?google=error');
    expect(users[1].googleSub).toBeNull();
  });

  test('si en otra pestaña entró otra persona, la vuelta no vincula a ninguna de las dos', async () => {
    users[1].password = await bcrypt.hash('Clave-Inventada-77', 4);
    const b = browser(users[0]);
    const query = await b.start('link');
    // Como en producción: la sesión nueva es Strict y no viaja en la vuelta.
    const credentials = { email: users[1].email, password: 'Clave-Inventada-77', callback: await b.open() };
    const res = await b.send('/login', { body: credentials });
    expect(res.status).toBe(200);
    expect(b.jar.get('b11_access').strict).toBe(true);
    expect(await b.back({ state: query.get('state'), code: 'c' })).toBe('/iniciar-sesion?google=error');
    expect(tokenRequest).toBeNull();
    expect(users.every((u) => !u.googleSub)).toBe(true);
  });

  test('si en el medio entró otra persona, salió o se cerraron las sesiones, no vincula', async () => {
    const b = browser(users[0]);
    let query = await b.start('link');
    // Con cookies que sí viajan (desarrollo): la sesión es de otra persona.
    b.jar.set('b11_access', { value: signAccessToken(users[1], 'jti') });
    expect(await b.back({ state: query.get('state'), code: 'c' })).toBe('/mi-familia?google=error');

    await b.start('link');
    await b.send('/logout', { body: {} });
    expect(b.jar.has('b11_google')).toBe(false);

    const c = browser(users[0]);
    query = await c.start('link');
    users[0].tokenVersion += 1;
    expect(await c.back({ state: query.get('state'), code: 'c' })).toBe('/mi-familia?google=error');
    expect(users.every((u) => !u.googleSub)).toBe(true);
  });
});
