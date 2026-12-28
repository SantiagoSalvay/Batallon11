const { hashRefresh, verifyAccessToken } = require('../utils/tokens');
const { publicIdOf, numericIds } = require('../testing/publicIds');

process.env.JWT_SECRET = 'x'.repeat(40);

// Doble en memoria: config/prisma.js reutiliza esta instancia si ya existe.
let sessions;
let user;
const matches = (row, where) =>
  Object.entries(where).every(([k, v]) => {
    if (v && typeof v === 'object' && 'gt' in v) return row[k] > v.gt;
    if (v && typeof v === 'object' && 'not' in v) return row[k] !== v.not;
    return row[k] === v;
  });
const db = {
  sesionRefresco: {
    findFirst: async ({ where }) => {
      const row = sessions.find((s) => matches(s, where));
      return row ? { ...row, usuario: user } : null;
    },
    updateMany: async ({ where, data }) => {
      const rows = sessions.filter((s) => matches(s, where));
      rows.forEach((s) => Object.assign(s, data));
      return { count: rows.length };
    },
    create: async ({ data }) => sessions.push({ id: data.jti, revokedAt: null, ...data }),
    deleteMany: async ({ where }) => {
      sessions = sessions.filter((s) => !matches(s, where));
    },
  },
  usuario: {
    update: async () => {
      user.tokenVersion += 1;
    },
    findUnique: async () => user,
    upsert: async ({ update }) => {
      user.password = update.password;
      user.tokenVersion += 1;
      return user;
    },
  },
  // Como Postgres: si la función lanza, se deshace todo lo que hizo adentro.
  $transaction: async (work) => {
    if (Array.isArray(work)) return Promise.all(work);
    const before = [sessions.map((s) => ({ ...s })), { ...user }];
    try {
      return await work(db);
    } catch (err) {
      [sessions, user] = before;
      throw err;
    }
  },
};
globalThis.__batallonPrisma = db;

const { refresh } = require('./authController');
const { syncUsersFromEnv } = require('../lib/syncUsers');

const session = (raw, extra) => ({
  id: raw,
  userId: 1,
  tokenHash: hashRefresh(raw),
  expiresAt: new Date(Date.now() + 60_000),
  revokedAt: null,
  ...extra,
});

async function callRefresh(raw) {
  const out = { status: 200, set: {}, cleared: [] };
  const res = {
    cookie: (name, value) => (out.set[name] = value),
    clearCookie: (name) => out.cleared.push(name),
    status: (code) => ((out.status = code), res),
    json: (body) => (out.body = body),
  };
  await refresh({ cookies: { b11_refresh: raw }, get: () => undefined }, res, (err) => {
    throw err;
  });
  return out;
}

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  user = { id: 1, publicId: publicIdOf(1), email: 'a@b.com', role: 'ADMIN', tokenVersion: 0, password: 'x' };
  sessions = [session('uno'), session('otro')];
});

describe('refresh', () => {
  test('rota el token y revoca el anterior', async () => {
    const out = await callRefresh('uno');
    expect(out.status).toBe(200);
    expect(out.body.user.id).toBe(publicIdOf(1));
    expect(numericIds(out.body)).toEqual([]);
    expect(verifyAccessToken(out.set.b11_access).sub).toBe(publicIdOf(1));
    expect(sessions.find((s) => s.id === 'uno').revokedAt).toBeInstanceOf(Date);
    expect((await callRefresh(out.set.b11_refresh)).status).toBe(200);
  });

  test('dos pestañas a la vez: una falla pero no se cierra ninguna sesión', async () => {
    await callRefresh('uno');
    const out = await callRefresh('uno');
    expect(out.status).toBe(401);
    expect(out.cleared).toEqual([]);
    expect(user.tokenVersion).toBe(0);
    expect(sessions).toHaveLength(3);
  });

  test('reuso fuera de la ventana: cierra todas las sesiones y persiste', async () => {
    sessions[0].revokedAt = new Date(Date.now() - 31_000);
    const out = await callRefresh('uno');
    expect(out.status).toBe(401);
    expect(out.cleared).toContain('b11_refresh');
    expect(user.tokenVersion).toBe(1);
    expect(sessions).toHaveLength(0);
    expect((await callRefresh('otro')).status).toBe(401);
  });
});

test('cambiar la contraseña invalida los refresh tokens abiertos', async () => {
  await syncUsersFromEnv({ ADMIN_EMAIL: 'a@b.com', ADMIN_PASSWORD: 'mate-fogon-carpa-rio-82' });
  expect(sessions).toHaveLength(0);
  expect((await callRefresh('uno')).status).toBe(401);
});
