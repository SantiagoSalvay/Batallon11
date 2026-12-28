const express = require('express');
const cookieParser = require('cookie-parser');

process.env.JWT_SECRET = 'x'.repeat(40);
process.env.TOTP_ENCRYPTION_KEY = 'k'.repeat(40);
process.env.ADMIN_EMAIL = 'jefa@example.com';
process.env.ADMIN_PASSWORD = 'mate-fogon-carpa-rio-82';

const { publicIdOf, numericIds } = require('../testing/publicIds');

let users = [];
const used = new Set();
const create = vi.fn(async ({ data }) => {
  if (users.some((u) => u.email === data.email)) {
    throw Object.assign(new Error('Unique constraint'), { code: 'P2002' });
  }
  const id = users.length + 1;
  const user = { id, publicId: publicIdOf(id), tokenVersion: 0, ...data };
  users.push(user);
  return user;
});
const findUnique = vi.fn(async ({ where }) => users.find((u) => u.email === where.email) ?? null);
globalThis.__batallonPrisma = {
  usuario: { findUnique, create, upsert: async ({ create: data }) => create({ data }) },
  sesionRefresco: { create: async () => {}, deleteMany: async () => {} },
  jtiAccesoRevocado: {
    findUnique: async ({ where }) => (used.has(where.jti) ? where : null),
    deleteMany: async () => {},
    create: async ({ data }) => {
      if (used.has(data.jti)) throw Object.assign(new Error('Unique constraint'), { code: 'P2002' });
      used.add(data.jti);
    },
  },
};

const { requireCsrf } = require('../middleware/csrf');
const errorHandler = require('../middleware/errorHandler');
const { decrypt } = require('../utils/cryptoAtRest');
const { registerSchema } = require('../schemas/authSchemas');
const legal = require('../../shared/legal.json');

const { version } = legal;
// Se prueba abierto aunque el sitio lo tenga cerrado.
legal.registroAbierto = true;

const CSRF = 'c'.repeat(64);
const PASSWORD = 'zorro-lunes-canoa-41';
const adult = {
  firstName: ' Lucía ',
  lastName: 'Pérez',
  dni: '30.111.222',
  birthDate: '1990-05-10',
  address: 'Calle Inventada 123',
  phone: '+54 (351) 555-0101',
  email: ' Lucia@Example.com ',
  password: PASSWORD,
  passwordConfirm: PASSWORD,
  acceptTerms: true,
};
const minor = { ...adult, email: 'nene@example.com', birthDate: `${new Date().getFullYear() - 10}-01-01` };

let server;
let base;
let logs;
let ip = 0;
const newIp = () => `10.0.0.${(ip += 1)}`;

/** Abre el formulario, como hace la página: el identificador y su cookie. */
async function openForm() {
  const res = await send('callback', {});
  return { ...(await res.json()), cookie: res.headers.getSetCookie()[0].split(';')[0] };
}

async function post(path, body, options) {
  if (typeof body === 'string') return send(path, body, options);
  const { callback, cookie } = await openForm();
  return send(path, { callback, ...body }, { ...options, cookie });
}

function send(path, body, { from = newIp(), csrf = CSRF, cookie = '' } = {}) {
  return fetch(`${base}/api/auth/${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Forwarded-For': from,
      Cookie: `b11_csrf=${CSRF}; ${cookie}`,
      ...(csrf && { 'X-CSRF-Token': csrf }),
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}
const errorsOf = (body) =>
  (registerSchema.safeParse(body).error?.issues ?? []).map((i) => i.path.join('.'));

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
  logs = [];
  for (const m of ['log', 'warn', 'error']) {
    vi.spyOn(console, m).mockImplementation((...args) => logs.push(require('util').inspect(args)));
  }
  create.mockClear();
});
afterEach(() => vi.useRealTimers());

test('con el registro cerrado, el servidor rechaza el alta y no guarda nada', async () => {
  legal.registroAbierto = false;
  try {
    expect((await post('register', adult)).status).toBe(403);
    expect(create).not.toHaveBeenCalled();
  } finally {
    legal.registroAbierto = true;
  }
});

test('nadie se adelanta a una cuenta del equipo: primero se sincronizan', async () => {
  const res = await post('register', { ...adult, email: 'jefa@example.com' });
  expect(res.status).toBe(201);
  expect(users).toHaveLength(1);
  expect(users[0].role).toBe('ADMIN');
  expect(users[0].datosRegistrado).toBeUndefined();
});

test('registro correcto: MEMBER aunque pida ADMIN, DNI cifrado, sin sesión y sin datos en el log', async () => {
  const res = await post('register', {
    ...adult,
    role: 'ADMIN',
    stageSlug: 'soles',
    id: 1,
    guardianName: { raro: true },
    guardianPhone: 'x',
    textsVersion: '1999-01-01',
    version: '1999-01-01',
    termsAt: '1999-01-01',
    consentAt: '1999-01-01',
    consentBy: 'ADULTO',
    photoConsent: true,
    photoConsentAt: '1999-01-01',
    photoConsentRevokedAt: '1999-01-01',
  });
  expect(res.status).toBe(201);
  expect(await res.json()).toEqual({ ok: true });
  // Solo se borra la del formulario: no queda ninguna sesión.
  expect(res.headers.getSetCookie()).toEqual([expect.stringMatching(/^b11_callback=;/)]);

  const { data } = create.mock.calls[0][0];
  const { password, datosRegistrado, ...account } = data;
  expect(account).toEqual({ email: 'lucia@example.com', name: 'Lucía', role: 'MEMBER' });
  expect(password).toMatch(/^\$2b\$10\$/);
  const { dniEncrypted, ...personal } = datosRegistrado.create;
  expect(dniEncrypted).not.toContain('30111222');
  expect(decrypt(dniEncrypted)).toBe('30111222');
  expect(personal).toEqual({
    firstName: 'Lucía',
    lastName: 'Pérez',
    address: 'Calle Inventada 123',
    phone: '543515550101',
    birthDate: new Date('1990-05-10'),
    textsVersion: version,
    termsAt: expect.any(Date),
    consentAt: personal.termsAt,
    consentBy: 'TITULAR',
  });
  expect(Date.now() - personal.termsAt).toBeLessThan(10_000);

  const entry = logs.join('\n');
  expect(entry).toContain('auth.register');
  expect(entry).toContain('newUserId');
  expect(entry).not.toMatch(/luc[ií]a|p[ée]rez|30111222|5550101|inventada/i);
});

test('email repetido: misma respuesta, tiempo parecido y no se escribe nada', async () => {
  const timed = async (body) => {
    const start = Date.now();
    const res = await post('register', body);
    const { date: _date, ...headers } = Object.fromEntries(res.headers);
    return { ms: Date.now() - start, seen: [res.status, await res.text(), headers] };
  };
  const fresh = await timed({ ...adult, email: 'nueva@example.com' });
  create.mockClear();
  const before = structuredClone(users);
  const repeated = await timed({ ...adult, email: 'nueva@example.com', firstName: 'Otra' });
  expect(repeated.seen).toEqual(fresh.seen);
  expect(repeated.seen[0]).toBe(201);
  expect(create).not.toHaveBeenCalled();
  expect(users).toEqual(before);
  expect(Math.min(fresh.ms, repeated.ms)).toBeGreaterThan(550);
});

test('el identificador del formulario se consume igual exista o no el email, y sin él no hay registro', async () => {
  const expired = { code: 'CALLBACK_INVALID', message: expect.stringContaining('Recargala') };
  for (const firstName of ['Primera', 'Repetida']) {
    const { callback, cookie } = await openForm();
    const body = { ...adult, email: 'consumo@example.com', firstName, callback };
    expect((await send('register', body, { cookie })).status).toBe(201);
    const again = await send('register', body, { cookie });
    expect(again.status).toBe(409);
    expect(await again.json()).toEqual(expired);
  }
  findUnique.mockClear();
  expect((await send('register', adult)).status).toBe(409);
  expect(findUnique).not.toHaveBeenCalled();
});

test('doble toque en "Registrarme": un solo registro', async () => {
  const { callback, cookie } = await openForm();
  const body = { ...adult, email: 'doble@example.com', callback };
  const both = await Promise.all([send('register', body, { cookie }), send('register', body, { cookie })]);
  expect(both.map((r) => r.status).sort()).toEqual([201, 409]);
  expect(create).toHaveBeenCalledTimes(1);
});

test('dos registros a la vez con el mismo email: los dos reciben 201 y queda uno', async () => {
  const body = { ...adult, email: 'carrera@example.com' };
  findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(null);
  const both = await Promise.all([post('register', body), post('register', body)]);
  expect(both.map((r) => r.status)).toEqual([201, 201]);
  expect(create).toHaveBeenCalledTimes(2);
  expect(users.filter((u) => u.email === body.email)).toHaveLength(1);
});

test('menor de 18: no crea la cuenta, aunque mande un adulto responsable', async () => {
  const guardian = { guardianName: 'Ana Pérez', guardianPhone: '351 555-0102' };
  const res = await post('register', { ...minor, ...guardian });
  expect(res.status).toBe(400);
  expect((await res.json()).errors).toEqual([
    { field: 'birthDate', message: 'Para crear la cuenta tenés que tener 18 años o más.' },
  ]);
  expect(create).not.toHaveBeenCalled();
});

test('sin acceptTerms no hay registro', async () => {
  const field = 'acceptTerms';
  for (const value of [undefined, false, 'true']) {
    const res = await post('register', { ...adult, email: 'sin@example.com', [field]: value });
    expect(res.status).toBe(400);
    expect((await res.json()).errors).toEqual([{ field, message: expect.any(String) }]);
  }
  expect(create).not.toHaveBeenCalled();
});

test.each([
  ['email del equipo', { email: 'Alguien@Batallon11.com' }, 'email'],
  ['DNI corto', { dni: '123.456' }, 'dni'],
  ['DNI con letras', { dni: '30111222a' }, 'dni'],
  ['fecha imposible', { birthDate: '2023-02-29' }, 'birthDate'],
  ['fecha futura', { birthDate: '2999-01-01' }, 'birthDate'],
  ['fecha anterior a 1900', { birthDate: '1899-12-31' }, 'birthDate'],
  ['celular corto', { phone: '555-0101' }, 'phone'],
  ['nombre en blanco', { firstName: '   ' }, 'firstName'],
  ['carácter nulo', { address: 'Calle\u0000 Falsa' }, 'address'],
  ['contraseña débil', { password: 'corta', passwordConfirm: 'corta' }, 'password'],
  ['contraseñas distintas', { passwordConfirm: 'otra' }, 'passwordConfirm'],
])('rechaza %s', (_name, change, field) => {
  expect(errorsOf({ ...adult, ...change })).toEqual([field]);
});

test('puede registrarse desde el día que cumple 18, con la fecha de Córdoba', () => {
  const body = { ...adult, birthDate: '2008-05-10' };
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime('2026-05-10T02:59:00Z');
  expect(errorsOf(body)).toEqual(['birthDate']);
  vi.setSystemTime('2026-05-10T03:00:00Z');
  expect(errorsOf(body)).toEqual([]);
  expect(errorsOf({ ...body, birthDate: '2026-05-11' })).toEqual(['birthDate']);
});

test('exige CSRF', async () => {
  expect((await post('register', adult, { csrf: null })).status).toBe(403);
  expect(create).not.toHaveBeenCalled();
});

test('corta en el pedido 11 desde la misma IP', async () => {
  const from = newIp();
  for (let i = 0; i < 10; i += 1) expect((await post('register', {}, { from })).status).toBe(400);
  const res = await post('register', {}, { from });
  expect(res.status).toBe(429);
  expect(Number(res.headers.get('retry-after'))).toBeGreaterThan(0);
  expect((await res.json()).message).toBeTruthy();
});

test('ni un error de la base ni un JSON roto dejan datos personales en el log', async () => {
  const dbError = Object.assign(new Error('Failing row contains (Lucía, 30111222)'), {
    name: 'PrismaClientKnownRequestError',
    code: 'P2039',
  });
  create.mockRejectedValueOnce(dbError);
  expect((await post('register', { ...adult, email: 'falla@example.com' })).status).toBe(500);

  const broken = await post('register', '{"firstName":"Lucía","dni":30111222x}');
  expect(broken.status).toBe(400);
  expect(await broken.text()).not.toContain('30111222');

  const out = logs.join('\n');
  expect(out).toContain('PrismaClientKnownRequestError P2039');
  expect(out).toContain('entity.parse.failed');
  expect(out).not.toMatch(/Lucía|30111222|falla@/);
});

test('el login de un registrado no devuelve sus datos personales', async () => {
  await post('register', { ...adult, email: 'login@example.com' });
  const res = await post('login', { email: 'login@example.com', password: PASSWORD });
  expect(res.status).toBe(200);
  const body = await res.json();
  expect(numericIds(body)).toEqual([]);
  expect(body).toEqual({
    ok: true,
    redirectTo: '/mi-familia',
    user: {
      id: users.at(-1).publicId,
      email: 'login@example.com',
      name: 'Lucía',
      role: 'MEMBER',
      stageSlug: null,
    },
  });
});
