const express = require('express');
const cookieParser = require('cookie-parser');

process.env.JWT_SECRET = 'x'.repeat(40);
process.env.TOTP_ENCRYPTION_KEY = 'k'.repeat(40);

const { encrypt } = require('../utils/cryptoAtRest');
const { signAccessToken } = require('../utils/tokens');
const { publicIdOf, numericIds } = require('../testing/publicIds');
const sheets = require('../utils/sheets');

const STAFF = { ADMIN: 1, EDITOR: 2, COORDINATOR: 3 };
const account = (id, role) => ({
  id,
  publicId: publicIdOf(id),
  role,
  email: `u${id}@example.com`,
  name: 'Lucía',
  stageSlug: role === 'COORDINATOR' ? 'soles' : null,
  tokenVersion: 0,
  password: 'hash-secreto',
  totpSecret: 'totp-secreto',
  createdAt: new Date('2026-01-02T03:04:05Z'),
});
const child = {
  id: 70,
  publicId: publicIdOf(70),
  titularId: null,
  firstName: 'Bruno',
  lastName: 'Pérez',
  birthDate: new Date('2016-01-01'),
  stageSlug: 'horneros-pichones',
  deactivatedAt: null,
  dniEncrypted: 'dni-hijo',
  dniHash: 'huella-hijo',
};
const memberRow = {
  ...account(10, 'MEMBER'),
  googleSub: 'sub-secreto',
  integrantes: [child],
  verificacion: {
    status: 'VERIFICADA',
    method: 'EN_PERSONA',
    decidedAt: new Date('2026-01-03T03:04:05Z'),
    decididaPor: { name: 'Administración' },
    reason: 'no viaja',
  },
  _count: { integrantes: 1 },
  datosRegistrado: {
    userId: 10,
    firstName: 'Lucía',
    lastName: 'Pérez',
    dniEncrypted: encrypt('30111222'),
    birthDate: new Date('1990-05-10'),
    address: 'Calle Inventada 123',
    phone: '3515550101',
    guardianName: null,
    guardianPhone: null,
    consentAt: new Date('2026-01-02T03:04:05Z'),
    textsVersion: '2026-12-24',
    termsAt: new Date('2026-01-02T03:04:05Z'),
    consentBy: 'TITULAR',
    photoConsentAt: null,
    photoConsentRevokedAt: null,
  },
};
let users;
const MEMBER = `members/${publicIdOf(10)}`;

// Como Prisma: devuelve solo lo pedido en select.
function pick(row, select) {
  if (!row || !select) return row ?? null;
  if (Array.isArray(row)) return row.map((r) => pick(r, select));
  return Object.fromEntries(
    Object.entries(select).map(([k, v]) => [k, v === true ? row[k] : pick(row[k], v.select)])
  );
}
const usuario = {
  findUnique: vi.fn(async ({ where, select }) => pick(users.find((u) => u.publicId === where.publicId), select)),
  findFirst: vi.fn(async ({ where, select }) =>
    pick(users.find((u) => u.publicId === where.publicId && u.role === where.role), select)
  ),
  findMany: vi.fn(async ({ where, select }) =>
    users.filter((u) => u.role === where.role).map((u) => pick(u, select))
  ),
  count: vi.fn(async ({ where }) => users.filter((u) => u.role === where.role).length),
  deleteMany: vi.fn(async ({ where }) => {
    const kept = users.filter((u) => u.id !== where.id || u.role !== where.role);
    const count = users.length - kept.length;
    users = kept;
    return { count };
  }),
};
const datosRegistrado = {
  updateMany: vi.fn(async ({ where, data }) => {
    const user = users.find((u) => u.publicId === where.usuario.publicId && u.role === where.usuario.role);
    const d = user?.datosRegistrado;
    if (!d?.photoConsentAt || d.photoConsentRevokedAt) return { count: 0 };
    Object.assign(d, data);
    return { count: 1 };
  }),
};
const draft = { id: 1, publicId: publicIdOf(1), published: false, stageSlug: null, imagenes: [] };
const publicacion = { findUnique: vi.fn(async () => draft), findMany: vi.fn(async () => [draft]) };
// Los demás modelos no existen: si un rechazo llegara a un controlador, daría 500 y no 403.
globalThis.__batallonPrisma = {
  usuario,
  datosRegistrado,
  publicacion,
  integrante: { findMany: async ({ where }) => (where.userId === 10 ? [{ ...child, approvedAt: new Date() }] : []) },
  listaAsistencia: { findMany: async () => [{ stageSlug: 'soles', date: new Date('2025-05-10') }] },
  $transaction: (fn) => fn({ ...globalThis.__batallonPrisma, $queryRaw: async () => [] }),
  jtiAccesoRevocado: { findUnique: async () => null },
};

const ROUTERS = {
  posts: require('./posts'),
  'stage-posts': require('./stagePosts'),
  gallery: require('./gallery'),
  'stage-gallery': require('./stageGallery'),
  events: require('./events'),
  stages: require('./stages'),
};

let server;
let base;
let logs;

async function call(method, path, role, body) {
  const id = STAFF[role] ?? 10;
  const res = await fetch(`${base}/api/${path}`, {
    method,
    headers: {
      ...(body && { 'Content-Type': 'application/json' }),
      ...(role && { Cookie: `b11_access=${signAccessToken({ publicId: publicIdOf(id), tokenVersion: 0 }, `j${id}`)}` }),
    },
    body: body && JSON.stringify(body),
  });
  expect(numericIds(await res.clone().json())).toEqual([]);
  return res;
}

beforeAll(async () => {
  const app = express();
  app.use(cookieParser(), express.json());
  for (const [name, router] of Object.entries(ROUTERS)) app.use(`/api/${name}`, router);
  app.use('/api/members', require('./members'));
  app.use(require('../middleware/errorHandler'));
  await new Promise((r) => (server = app.listen(0, '127.0.0.1', r)));
  base = `http://127.0.0.1:${server.address().port}`;
});
afterAll(() => server.close());
beforeEach(() => {
  users = [...Object.entries(STAFF).map(([role, id]) => account(id, role)), memberRow];
  Object.assign(memberRow.datosRegistrado, { photoConsentAt: null, photoConsentRevokedAt: null });
  logs = [];
  for (const m of ['log', 'error']) {
    vi.spyOn(console, m).mockImplementation((...args) => logs.push(require('util').inspect(args)));
  }
  vi.clearAllMocks();
});

describe('un MEMBER no entra al panel', () => {
  const { authRequired } = require('../middleware/auth');
  // Todas las rutas que escriben o piden sesión, sacadas de los propios routers.
  const guarded = Object.entries(ROUTERS).flatMap(([name, router]) =>
    router.stack.flatMap(({ route }) =>
      Object.keys(route.methods)
        .filter((m) => m !== 'get' || route.stack.some((l) => l.handle === authRequired))
        .map((m) => [m.toUpperCase(), `${name}${route.path.replace(':id', publicIdOf(1))}`])
    )
  );

  test('se recorren todas', () => expect(guarded).toHaveLength(16));

  test.each(guarded)('%s /api/%s', async (method, path) => {
    const query = method === 'GET' ? '?stageSlug=soles' : '';
    expect((await call(method, path + query, 'MEMBER')).status).toBe(403);
    expect((await call(method, path + query)).status).toBe(401);
    expect(publicacion.findMany).not.toHaveBeenCalled();
  });

  test('no ve borradores, y el equipo sí', async () => {
    expect((await call('GET', 'posts?drafts=1', 'MEMBER')).status).toBe(403);
    expect((await call('GET', `posts/${publicIdOf(1)}`, 'MEMBER')).status).toBe(404);
    expect((await call('GET', `posts/${publicIdOf(1)}`, 'EDITOR')).status).toBe(200);
    expect((await call('GET', 'stage-posts?stageSlug=soles', 'COORDINATOR')).status).toBe(200);
  });
});

describe('/api/members', () => {
  test.each([
    ['POST', 'members/search', {}],
    ['GET', MEMBER],
    ['POST', `${MEMBER}/revoke-photo-consent`],
    ['DELETE', MEMBER],
  ])('%s /api/%s es solo para ADMIN', async (method, path, body) => {
    expect((await call(method, path, undefined, body)).status).toBe(401);
    for (const role of ['EDITOR', 'COORDINATOR', 'MEMBER']) {
      expect((await call(method, path, role, body)).status).toBe(403);
    }
    expect(users).toHaveLength(4);
    expect(usuario.findMany).not.toHaveBeenCalled();
    expect(usuario.findFirst).not.toHaveBeenCalled();
    expect(datosRegistrado.updateMany).not.toHaveBeenCalled();
  });

  test('la lista no trae DNI ni dirección, ni se los pide a la base', async () => {
    const res = await call('POST', 'members/search', 'ADMIN', { q: ' lu_c  PÉREZ ', page: 2 });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      items: [
        {
          id: publicIdOf(10),
          firstName: 'Lucía',
          lastName: 'Pérez',
          age: expect.any(Number),
          isMinor: false,
          needsReview: false,
          phone: '3515550101',
          email: 'u10@example.com',
          createdAt: '2026-01-02T03:04:05.000Z',
          childrenCount: 1,
        },
      ],
      page: 2,
      pageSize: 20,
      total: 1,
      totalMembers: 1,
    });
    const query = usuario.findMany.mock.calls[0][0];
    expect(query.select).toEqual({
      publicId: true,
      email: true,
      createdAt: true,
      datosRegistrado: {
        select: { firstName: true, lastName: true, birthDate: true, phone: true },
      },
      _count: { select: { integrantes: { where: { titularId: null, deactivatedAt: null } } } },
    });
    expect(query).toMatchObject({ skip: 20, take: 20 });
    // Una condición por palabra, con los comodines de LIKE escapados.
    expect(query.where.role).toBe('MEMBER');
    expect(query.where.AND.map((w) => w.OR[1].email.contains)).toEqual(['lu\\_c', 'PÉREZ']);
  });

  test.each([{ q: 'a'.repeat(101) }, { page: 0 }, { page: 1.5 }, { q: 'a\u0000' }])(
    'búsqueda inválida %#',
    async (body) => {
      expect((await call('POST', 'members/search', 'ADMIN', body)).status).toBe(400);
    }
  );

  test('la ficha descifra el DNI, no trae secretos y audita solo ids', async () => {
    const res = await call('GET', MEMBER, 'ADMIN');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      id: publicIdOf(10),
      firstName: 'Lucía',
      lastName: 'Pérez',
      email: 'u10@example.com',
      phone: '3515550101',
      address: 'Calle Inventada 123',
      dni: '30111222',
      birthDate: '1990-05-10',
      age: expect.any(Number),
      isMinor: false,
      needsReview: false,
      guardianName: null,
      guardianPhone: null,
      consentAt: '2026-01-02T03:04:05.000Z',
      textsVersion: '2026-12-24',
      termsAt: '2026-01-02T03:04:05.000Z',
      consentBy: 'TITULAR',
      photoConsentAt: null,
      photoConsentRevokedAt: null,
      createdAt: '2026-01-02T03:04:05.000Z',
      googleLinked: true,
      identity: {
        status: 'VERIFICADA',
        method: 'EN_PERSONA',
        decidedAt: '2026-01-03T03:04:05.000Z',
        decidedBy: 'Administración',
      },
      children: [
        {
          id: publicIdOf(70),
          firstName: 'Bruno',
          lastName: 'Pérez',
          age: expect.any(Number),
          stageSlug: 'horneros-pichones',
          isSelf: false,
          deactivatedAt: null,
        },
      ],
    });
    const out = logs.join('\n');
    expect(out).toContain('"action":"member.view"');
    expect(out).toContain('"memberId":10');
    expect(out).not.toMatch(/Lucía|Pérez|30111222|3515550101|@example/);
  });

  test('sin verificación y con el DNI ilegible, la ficha se abre igual', async () => {
    const { verificacion, datosRegistrado: d } = memberRow;
    const { dniEncrypted } = d;
    memberRow.verificacion = null;
    d.dniEncrypted = 'a.b.c';
    const res = await call('GET', MEMBER, 'ADMIN');
    memberRow.verificacion = verificacion;
    d.dniEncrypted = dniEncrypted;
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      dni: null,
      identity: { status: 'FALTA', method: null, decidedAt: null, decidedBy: null },
    });
  });

  test('una foto vencida sin limpiar figura como FALTA, igual que en "Por verificar"', async () => {
    const { verificacion } = memberRow;
    const status = async (days) => {
      const submittedAt = new Date(Date.now() - days * 864e5);
      memberRow.verificacion = { ...verificacion, status: 'EN_REVISION', method: 'FOTO', submittedAt };
      return (await (await call('GET', MEMBER, 'ADMIN')).json()).identity.status;
    };
    const seen = [await status(29), await status(31)];
    memberRow.verificacion = verificacion;
    expect(seen).toEqual(['EN_REVISION', 'FALTA']);
  });

  test('la cuenta de un menor, de antes, queda marcada para revisar', async () => {
    const adult = memberRow.datosRegistrado.birthDate;
    memberRow.datosRegistrado.birthDate = new Date('2014-03-02');
    const list = await (await call('POST', 'members/search', 'ADMIN', {})).json();
    const card = await (await call('GET', MEMBER, 'ADMIN')).json();
    memberRow.datosRegistrado.birthDate = adult;
    expect(list.items[0].needsReview).toBe(true);
    expect(card.needsReview).toBe(true);
  });

  test.each([publicIdOf(1), publicIdOf(999)])('la cuenta %s, del equipo o inexistente, da 404', async (id) => {
    for (const [method, path] of [['GET', ''], ['POST', '/revoke-photo-consent']]) {
      const res = await call(method, `members/${id}${path}`, 'ADMIN');
      expect([res.status, await res.json()]).toEqual([404, { message: 'Registrado no encontrado' }]);
    }
  });

  test.each(['10', 'abc', '99999999999', '-1'])('el identificador %s da 404 sin ir a la base', async (id) => {
    for (const [method, path] of [['GET', ''], ['POST', '/revoke-photo-consent'], ['DELETE', '']]) {
      const res = await call(method, `members/${id}${path}`, 'ADMIN');
      expect([res.status, await res.json()]).toEqual([404, { message: 'Registrado no encontrado' }]);
    }
    // La única búsqueda es la de la sesión de quien pide.
    expect(usuario.findUnique).toHaveBeenCalledTimes(3);
    expect(usuario.findFirst).not.toHaveBeenCalled();
    expect(datosRegistrado.updateMany).not.toHaveBeenCalled();
    expect(usuario.deleteMany).not.toHaveBeenCalled();
  });

  test('retirar el permiso de fotos: guarda la primera fecha y audita solo ids', async () => {
    const path = `${MEMBER}/revoke-photo-consent`;
    memberRow.datosRegistrado.photoConsentAt = new Date('2026-01-02T03:04:05Z');
    const first = await call('POST', path, 'ADMIN');
    expect(first.status).toBe(200);
    const body = await first.json();
    expect(body).toEqual({ photoConsentRevokedAt: expect.any(String) });
    expect(Date.now() - new Date(body.photoConsentRevokedAt)).toBeLessThan(10_000);

    const again = await call('POST', path, 'ADMIN');
    expect(again.status).toBe(200);
    expect(await again.json()).toEqual(body);

    const out = logs.join('\n');
    expect(out.match(/"action":"member.photo_consent.revoke"/g)).toHaveLength(1);
    expect(out).toContain('"memberId":10');
    expect(out).not.toMatch(/Lucía|Pérez|30111222|3515550101|@example/);
  });

  test('retirar un permiso que nunca se dio es 409', async () => {
    const res = await call('POST', `${MEMBER}/revoke-photo-consent`, 'ADMIN');
    expect(res.status).toBe(409);
    expect((await res.json()).message).toBeTruthy();
    expect(memberRow.datosRegistrado.photoConsentRevokedAt).toBeNull();
  });

  test('elimina a un registrado y nunca a una cuenta del equipo', async () => {
    for (const id of Object.values(STAFF)) {
      expect((await call('DELETE', `members/${publicIdOf(id)}`, 'ADMIN')).status).toBe(403);
    }
    expect(users).toHaveLength(4);

    const mark = vi.spyOn(sheets, 'markSheets').mockResolvedValue();
    vi.spyOn(sheets, 'flushSheets').mockRejectedValue(new Error('Google caído'));
    const res = await call('DELETE', MEMBER, 'ADMIN');
    expect(mark.mock.calls[0][1]).toEqual(
      expect.arrayContaining(['horneros-pichones:chicos', 'resumen', 'soles:asistencia:2025'])
    );
    expect(await res.json()).toEqual({ ok: true });
    expect(users.map((u) => u.id)).toEqual([1, 2, 3]);
    expect(usuario.deleteMany).toHaveBeenLastCalledWith({ where: { id: 10, role: 'MEMBER' } });
    expect(logs.join('\n')).toContain('"action":"member.delete"');

    expect((await call('DELETE', MEMBER, 'ADMIN')).status).toBe(404);
  });

  test('si otra pestaña la borró recién, eliminar es 404 y no "cuenta del equipo"', async () => {
    usuario.deleteMany.mockResolvedValueOnce({ count: 0 });
    expect((await call('DELETE', MEMBER, 'ADMIN')).status).toBe(404);
  });
});
