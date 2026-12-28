const express = require('express');
const cookieParser = require('cookie-parser');

process.env.JWT_SECRET = 'x'.repeat(40);
process.env.TOTP_ENCRYPTION_KEY = 'k'.repeat(40);
process.env.LEGAL_DATOS_DE_PRUEBA = '1';

const { encrypt, decrypt } = require('../utils/cryptoAtRest');
const { dniHash } = require('../utils/dniHash');
const { signAccessToken } = require('../utils/tokens');
const { publicIdOf, numericIds } = require('../testing/publicIds');
const legal = require('../../shared/legal.json');
const sheets = require('../utils/sheets');

const { version } = legal;

// Mediodía del 10 de junio de 2026 en Córdoba.
const NOW = new Date('2026-06-10T15:00:00Z');
const ADMIN = 1;
const EDITOR = 2;
const HORNEROS = 3;
const SOLES = 4;
const NO_STAGE = 5;
const FAMILY = 10;
const OTHER = 11;
const MINOR = 12;

let users;
let people;
let nextId;
let logs;
let identities;
let photos;
let lists;

const account = (id, role, stageSlug = null) => ({
  id,
  publicId: publicIdOf(id),
  role,
  stageSlug,
  email: `u${id}@example.com`,
  name: 'Nombre',
  tokenVersion: 0,
  googleSub: null,
});
const family = (id, dni, birthDate) => ({
  ...account(id, 'MEMBER'),
  datosRegistrado: {
    userId: id,
    firstName: 'Lucía',
    lastName: 'Pérez',
    dniEncrypted: encrypt(dni),
    birthDate: new Date(birthDate),
    address: 'Calle Inventada 123',
    phone: '3515550101',
  },
});

// Prisma en memoria: solo los filtros y las escrituras que usan estas rutas.
const same = (a, b) => (a instanceof Date && b instanceof Date ? +a === +b : a === b);
function matches(row, where = {}) {
  return Object.entries(where).every(([key, want]) => {
    if (want === undefined) return true;
    if (key === 'AND') return want.every((w) => matches(row, w));
    if (key === 'OR') return want.some((w) => matches(row, w));
    if (want === null || typeof want !== 'object') return same(row[key], want);
    if ('in' in want) return want.in.includes(row[key]);
    if ('not' in want) return !same(row[key], want.not);
    return row[key].toLowerCase().includes(want.contains.toLowerCase());
  });
}
const prismaError = (code) => Object.assign(new Error('datos privados'), { code, name: 'PrismaClientKnownRequestError' });
const full = (row) => row && { ...row, usuario: users.find((u) => u.id === row.userId) };
const identityOf = (id) => identities.find((v) => v.userId === id) ?? null;
function checkUnique(row) {
  const clash = people.some(
    (p) =>
      p.id !== row.id &&
      ((p.userId === row.userId && p.dniHash === row.dniHash) ||
        (row.titularId !== null && p.titularId === row.titularId))
  );
  if (clash) throw prismaError('P2002');
}
function write(row, { fichaSalud, ...data }) {
  const next = { ...row, ...data };
  if (fichaSalud) next.fichaSalud = { integranteId: row.id, ...fichaSalud.upsert.create };
  checkUnique(next);
  people = people.map((p) => (p.id === row.id ? next : p));
  return next;
}
const integrante = {
  findMany: vi.fn(async ({ where }) => people.filter((p) => matches(p, where)).map(full)),
  findFirst: vi.fn(async ({ where }) => full(people.find((p) => matches(p, where))) ?? null),
  count: vi.fn(async ({ where }) => people.filter((p) => matches(p, where)).length),
  groupBy: vi.fn(async ({ where }) => {
    const slugs = people.filter((p) => matches(p, where)).map((p) => p.stageSlug);
    return [...new Set(slugs)].map((stageSlug) => ({
      stageSlug,
      _count: slugs.filter((s) => s === stageSlug).length,
    }));
  }),
  create: vi.fn(async ({ data }) => {
    const id = nextId++;
    const row = {
      id,
      publicId: publicIdOf(id),
      photoConsentAt: null,
      photoConsentRevokedAt: null,
      deactivatedAt: null,
      approvedAt: null,
      fichaSalud: null,
      createdAt: new Date(),
      ...data,
    };
    checkUnique(row);
    people.push(row);
    return full(row);
  }),
  update: vi.fn(async ({ where, data }) => {
    const row = people.find((p) => matches(p, where));
    if (!row) throw prismaError('P2025');
    return full(write(row, data));
  }),
  updateMany: vi.fn(async ({ where, data }) => {
    const rows = people.filter((p) => matches(p, where));
    rows.forEach((row) => write(row, data));
    return { count: rows.length };
  }),
  deleteMany: vi.fn(async ({ where }) => {
    const before = people.length;
    people = people.filter((p) => !matches(p, where));
    return { count: before - people.length };
  }),
};
const fichaSalud = {
  deleteMany: vi.fn(async ({ where }) => {
    people = people.map((p) => (p.id === where.integranteId ? { ...p, fichaSalud: null } : p));
    return { count: 1 };
  }),
};
const db = {
  integrante,
  fichaSalud,
  jtiAccesoRevocado: { findUnique: async () => null },
  verificacionIdentidad: {
    findUnique: vi.fn(async ({ where }) => identityOf(where.userId)),
    update: vi.fn(async ({ where, data }) => {
      const old = identityOf(where.userId);
      identities = identities.map((v) =>
        v === old ? { ...old, ...data, version: old.version + data.version.increment } : v
      );
    }),
  },
  fotoDni: {
    deleteMany: vi.fn(async ({ where }) => {
      photos = photos.filter((id) => id !== where.userId);
    }),
  },
  listaAsistencia: {
    findMany: vi.fn(async ({ where }) =>
      lists.filter((l) => l.ids.some((id) => where.asistencias.some.integranteId.in.includes(id)))
    ),
  },
  usuario: {
    findUnique: vi.fn(async ({ where }) => {
      const user = users.find((u) => u.id === where.id || u.publicId === where.publicId);
      return user
        ? { ...user, verificacion: identityOf(user.id), integrantes: people.filter((p) => p.userId === user.id) }
        : null;
    }),
    update: vi.fn(async ({ where, data }) => Object.assign(users.find((u) => u.id === where.id), data)),
  },
  datosRegistrado: {
    findUnique: vi.fn(async ({ where }) => {
      const data = users.find((u) => u.id === where.userId)?.datosRegistrado;
      return data ? { ...data } : null;
    }),
    update: vi.fn(async ({ where, data }) =>
      Object.assign(users.find((u) => u.id === where.userId).datosRegistrado, data)
    ),
    create: vi.fn(async ({ data }) => {
      const user = users.find((u) => u.id === data.userId);
      if (user.datosRegistrado) throw prismaError('P2002');
      user.datosRegistrado = { ...data };
    }),
  },
};
// Como FOR UPDATE: quien pide el bloqueo espera a que termine la transacción que lo tiene.
let locked = Promise.resolve();
db.$transaction = vi.fn(async (fn) => {
  let release = () => {};
  const tx = {
    ...db,
    $queryRaw: ([query], ids) => {
      if (query.includes('"integrantes"')) return people.filter((p) => ids.includes(p.publicId));
      if (!query.includes('"usuarios"')) return [];
      const previous = locked;
      locked = new Promise((r) => (release = r));
      return previous;
    },
  };
  const before = [people, identities, photos];
  try {
    return await fn(tx);
  } catch (err) {
    [people, identities, photos] = before;
    throw err;
  } finally {
    release();
  }
});
globalThis.__batallonPrisma = db;

let server;
let base;

async function call(method, path, userId, body) {
  const res = await fetch(`${base}/api/${path}`, {
    method,
    headers: {
      ...(body && { 'Content-Type': 'application/json' }),
      ...(userId && {
        Cookie: `b11_access=${signAccessToken({ publicId: publicIdOf(userId), tokenVersion: 0 }, `j${userId}`)}`,
      }),
    },
    body: body && JSON.stringify(body),
  });
  const text = await res.text();
  const json = JSON.parse(text);
  expect(numericIds(json)).toEqual([]);
  return { status: res.status, text, body: json };
}

const child = (over = {}) => ({
  firstName: 'Bruno',
  lastName: 'Pérez',
  dni: '50.111.222',
  birthDate: '2017-03-04',
  relationship: 'MADRE',
  emergency: { name: 'Tía Inventada', relationship: 'Tía', phone: '351 555-0202' },
  photoConsent: false,
  ...over,
});
const no = { answer: 'NO', detail: '' };
const health = (over = {}) => ({
  allergies: { answer: 'YES', detail: 'Maní\nPolen' },
  conditions: no,
  medication: { answer: 'TALK', detail: 'no se guarda' },
  diet: no,
  insurance: 'Obra Inventada',
  ...over,
});
const add = async (over, userId = FAMILY) => (await call('POST', 'family/members', userId, child(over))).body;
const row = (id) => people.find((p) => p.id === id || p.publicId === id);

beforeAll(async () => {
  const app = express();
  app.use(cookieParser(), express.json());
  app.use('/api/family', require('./family'));
  app.use('/api/children', require('./children'));
  app.use(require('../middleware/errorHandler'));
  await new Promise((r) => (server = app.listen(0, '127.0.0.1', r)));
  base = `http://127.0.0.1:${server.address().port}`;
});
afterAll(() => {
  vi.useRealTimers();
  server.close();
});
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
  users = [
    account(ADMIN, 'ADMIN'),
    account(EDITOR, 'EDITOR'),
    account(HORNEROS, 'COORDINATOR', 'horneros-pichones'),
    account(SOLES, 'COORDINATOR', 'soles'),
    account(NO_STAGE, 'COORDINATOR'),
    family(FAMILY, '30111222', '1990-05-10'),
    family(OTHER, '30333444', '1988-05-10'),
    family(MINOR, '48111222', '2014-03-02'),
  ];
  const verified = { status: 'VERIFICADA', method: 'FOTO', submittedAt: NOW, decidedAt: NOW, version: 2 };
  identities = [FAMILY, OTHER, MINOR].map((userId) => ({ ...verified, userId }));
  photos = [];
  lists = [];
  people = [];
  nextId = 100;
  logs = [];
  for (const m of ['log', 'error']) {
    vi.spyOn(console, m).mockImplementation((...args) => logs.push(require('util').inspect(args)));
  }
  vi.clearAllMocks();
  vi.spyOn(sheets, 'markSheets').mockImplementation(async () => {});
  vi.spyOn(sheets, 'flushSheets').mockImplementation(async () => {});
});

describe('permisos', () => {
  test.each([
    ['GET', 'family'],
    ['PUT', 'family/account', {}],
    ['POST', 'family/members', {}],
    ['PUT', `family/members/${publicIdOf(100)}`, {}],
    ['PUT', `family/members/${publicIdOf(100)}/photo-consent`, {}],
    ['PUT', `family/members/${publicIdOf(100)}/health`, {}],
    ['DELETE', `family/members/${publicIdOf(100)}/health`],
    ['POST', `family/members/${publicIdOf(100)}/deactivate`],
  ])('%s /api/%s es solo para MEMBER', async (method, path, body) => {
    expect((await call(method, path, undefined, body)).status).toBe(401);
    for (const id of [ADMIN, EDITOR, HORNEROS]) {
      expect((await call(method, path, id, body)).status).toBe(403);
    }
  });

  test.each([
    ['POST', 'children/search', {}, [EDITOR, FAMILY, NO_STAGE]],
    ['POST', 'children/print', {}, [EDITOR, FAMILY, NO_STAGE]],
    ['GET', `children/${publicIdOf(100)}`, undefined, [EDITOR, FAMILY, NO_STAGE]],
    ['PUT', 'children/stage', { ids: [publicIdOf(100)], stageSlug: 'soles' }, [EDITOR, FAMILY, HORNEROS]],
    ['POST', `children/${publicIdOf(100)}/deactivate`, undefined, [EDITOR, FAMILY, HORNEROS]],
    ['DELETE', `children/${publicIdOf(100)}`, undefined, [EDITOR, FAMILY, HORNEROS]],
  ])('%s /api/%s rechaza a quien no corresponde', async (method, path, body, rejected) => {
    await add();
    const before = people;
    expect((await call(method, path, undefined, body)).status).toBe(401);
    for (const id of rejected) expect((await call(method, path, id, body)).status).toBe(403);
    expect(people).toBe(before);
  });

  test('estar en Soles o de baja no da ningún permiso', async () => {
    const { body: self } = await call('POST', 'family/members', FAMILY, {
      isSelf: true,
      emergency: null,
      photoConsent: false,
    });
    await call('PUT', 'children/stage', ADMIN, { ids: [self.id], stageSlug: 'soles' });
    expect(row(self.id).stageSlug).toBe('soles');
    expect((await call('POST', 'children/search', FAMILY, {})).status).toBe(403);
    expect((await call('GET', `children/${self.id}`, FAMILY)).status).toBe(403);
    await call('POST', `family/members/${self.id}/deactivate`, FAMILY);
    expect((await call('POST', 'children/search', FAMILY, {})).status).toBe(403);
  });
});

describe('quien entró con Google y no cargó sus datos', () => {
  const NEW = 13;
  const data = {
    firstName: 'Marta',
    lastName: 'Inventada',
    dni: '31222333',
    birthDate: '1984-03-10',
    address: 'Calle Inventada 9',
    phone: '3515550044',
    acceptTerms: true,
  };
  beforeEach(() => {
    users.push({ ...account(NEW, 'MEMBER'), googleSub: 'g', datosRegistrado: null });
  });

  test('ve su familia vacía y no puede anotar ni corregir nada todavía', async () => {
    const { status, body } = await call('GET', 'family', NEW);
    expect(status).toBe(200);
    expect(body).toMatchObject({ members: [], account: { needsData: true, canAdd: false, googleLinked: true } });
    expect((await call('PUT', 'family/account', NEW, data)).status).toBe(404);
    expect((await call('POST', 'family/members', NEW, child())).status).toBe(403);
  });

  test('carga sus datos una sola vez, con 18 años o más y aceptando los términos', async () => {
    for (const bad of [{ acceptTerms: false }, { birthDate: '2008-06-11' }]) {
      expect((await call('POST', 'family/account', NEW, { ...data, ...bad })).status).toBe(400);
    }
    expect((await call('POST', 'family/account', ADMIN, data)).status).toBe(403);
    expect(users.find((u) => u.id === NEW).datosRegistrado).toBeNull();

    const { status, body } = await call('POST', 'family/account', NEW, { ...data, email: 'otro@example.com' });
    expect(status).toBe(200);
    expect(body.account).toMatchObject({ lastName: 'Inventada', dni: '31222333', email: `u${NEW}@example.com` });
    expect(body.account.needsData).toBeUndefined();
    const saved = users.find((u) => u.id === NEW).datosRegistrado;
    expect(decrypt(saved.dniEncrypted)).toBe('31222333');
    expect(saved).toMatchObject({ consentBy: 'TITULAR', textsVersion: version, termsAt: expect.any(Date) });
    expect((await call('POST', 'family/account', NEW, data)).status).toBe(409);
  });
});

describe('una familia', () => {
  test('no ve ni toca a una persona ajena: 404 igual que si no existiera', async () => {
    const { id } = await add();
    const before = people;
    for (const target of [id, publicIdOf(999)]) {
      for (const [method, path, body] of [
        ['PUT', '', child()],
        ['PUT', '', {}],
        ['PUT', '/photo-consent', { granted: true }],
        ['PUT', '/health', { health: health(), consent: true }],
        ['DELETE', '/health'],
        ['POST', '/deactivate'],
      ]) {
        const res = await call(method, `family/members/${target}${path}`, OTHER, body);
        expect([res.status, res.body]).toEqual([404, { message: 'Persona no encontrada' }]);
      }
    }
    expect(people).toBe(before);
    expect((await call('GET', 'family', OTHER)).body.members).toEqual([]);
  });

  test.each(['100', 'abc'])('el identificador %s es 404 sin buscar a nadie en la base', async (id) => {
    await add();
    vi.clearAllMocks();
    for (const [method, path, who, body] of [
      ['PUT', `family/members/${id}`, FAMILY, child()],
      ['PUT', `family/members/${id}/photo-consent`, FAMILY, { granted: true }],
      ['PUT', `family/members/${id}/health`, FAMILY, { health: health(), consent: true }],
      ['DELETE', `family/members/${id}/health`, FAMILY],
      ['POST', `family/members/${id}/deactivate`, FAMILY],
      ['GET', `children/${id}`, ADMIN],
      ['GET', `children/${id}`, HORNEROS],
      ['POST', `children/${id}/deactivate`, ADMIN],
      ['DELETE', `children/${id}`, ADMIN],
      // Antes de validar el resto: la etapa tampoco sirve.
      ['PUT', 'children/stage', ADMIN, { ids: [publicIdOf(100), id], stageSlug: 'x' }],
      ['PUT', 'children/stage', ADMIN, { ids: [Number(id)], stageSlug: 'soles' }],
    ]) {
      const res = await call(method, path, who, body);
      expect([res.status, res.body]).toEqual([404, { message: 'Persona no encontrada' }]);
    }
    for (const fn of Object.values(integrante)) expect(fn).not.toHaveBeenCalled();
    expect(db.$transaction).not.toHaveBeenCalled();
    expect(people).toHaveLength(1);
  });

  test('agrega a un hijo: la etapa la pone el servidor y el DNI queda cifrado', async () => {
    const res = await call(
      'POST',
      'family/members',
      FAMILY,
      child({ stageSlug: 'soles', userId: OTHER, photoConsent: true })
    );
    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      id: publicIdOf(100),
      isSelf: false,
      relationship: 'MADRE',
      firstName: 'Bruno',
      lastName: 'Pérez',
      dni: '50111222',
      birthDate: '2017-03-04',
      age: 9,
      stageSlug: 'horneros-pichones',
      emergency: { name: 'Tía Inventada', relationship: 'Tía', phone: '3515550202' },
      photoConsentAt: NOW.toISOString(),
      photoConsentRevokedAt: null,
      deactivatedAt: null,
      approved: true,
      health: null,
      healthUpdatedAt: null,
      healthConsentAt: null,
    });
    const saved = row(100);
    expect(saved).toMatchObject({ userId: FAMILY, titularId: null, photoTextsVersion: version });
    expect(JSON.stringify(saved)).not.toContain('50111222');
    expect(decrypt(saved.dniEncrypted)).toBe('50111222');
    expect(saved.dniHash).toMatch(/^[0-9a-f]{64}$/);

    const mine = await call('GET', 'family', FAMILY);
    expect(mine.body).toEqual({
      account: {
        firstName: 'Lucía',
        lastName: 'Pérez',
        email: 'u10@example.com',
        dni: '30111222',
        birthDate: '1990-05-10',
        address: 'Calle Inventada 123',
        phone: '3515550101',
        googleLinked: false,
        canEnroll: true,
        canAdd: true,
      },
      identity: {
        status: 'VERIFICADA',
        method: 'FOTO',
        reason: null,
        submittedAt: NOW.toISOString(),
        expiresAt: null,
        decidedAt: NOW.toISOString(),
      },
      members: [res.body],
      maxMembers: 10,
    });
    expect(mine.text).not.toContain(saved.dniHash);
    expect(logs.join('\n')).not.toMatch(/Bruno|Pérez|50111222|Tía|355550/);
  });

  test('datos inválidos: 400 por campo y no se guarda nada', async () => {
    const res = await call(
      'POST',
      'family/members',
      FAMILY,
      child({
        firstName: ' ',
        dni: '12',
        birthDate: '2026-06-11',
        relationship: 'TIO',
        emergency: { name: 'Ana', relationship: '', phone: '' },
      })
    );
    expect(res.status).toBe(400);
    expect(res.body.errors.map((e) => e.field)).toEqual(
      expect.arrayContaining([
        'firstName',
        'dni',
        'birthDate',
        'relationship',
        'emergency.relationship',
        'emergency.phone',
      ])
    );
    expect(people).toEqual([]);
  });

  test('la cuenta de un menor no puede agregar personas', async () => {
    expect((await call('GET', 'family', MINOR)).body.account.canEnroll).toBe(false);
    expect((await call('POST', 'family/members', MINOR, child())).status).toBe(403);
    const self = { isSelf: true, emergency: null, photoConsent: false };
    expect((await call('POST', 'family/members', MINOR, self)).status).toBe(403);
    expect(people).toEqual([]);
  });

  test('la cuenta de un menor no puede corregir sus datos, tampoco la fecha de nacimiento', async () => {
    const before = structuredClone(users);
    const data = {
      firstName: 'Luz',
      lastName: 'Gómez',
      dni: '30111223',
      address: 'Otra Calle 456',
      phone: '3515550109',
    };
    for (const birthDate of ['1990-01-01', '2014-03-02']) {
      const res = await call('PUT', 'family/account', MINOR, { ...data, birthDate });
      expect([res.status, res.body.message]).toEqual([
        403,
        'Esta cuenta es de una persona menor de 18 años. Para corregir los datos, escribile al batallón.',
      ]);
    }
    expect(users).toEqual(before);
  });

  test('"Anotarme a mí" usa los datos de la cuenta, una sola vez', async () => {
    const self = { isSelf: true, emergency: null, photoConsent: false, firstName: 'Otro', dni: '1' };
    const res = await call('POST', 'family/members', FAMILY, self);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      isSelf: true,
      relationship: null,
      firstName: 'Lucía',
      dni: '30111222',
      age: 36,
      stageSlug: 'baqueanos',
    });
    expect((await call('POST', 'family/members', FAMILY, self)).status).toBe(409);

    // Al corregirse solo cambia el contacto: lo demás sale de la cuenta.
    const edited = await call('PUT', `family/members/${res.body.id}`, FAMILY, child());
    expect(edited.body).toMatchObject({ firstName: 'Lucía', relationship: null, dni: '30111222' });
    expect(edited.body.emergency.name).toBe('Tía Inventada');
  });

  test('un hijo no puede llevar el DNI del titular', async () => {
    const res = await call('POST', 'family/members', FAMILY, child({ dni: '30111222' }));
    expect([res.status, res.body.errors[0].field]).toEqual([400, 'dni']);
    const { id } = await add();
    expect((await call('PUT', `family/members/${id}`, FAMILY, child({ dni: '30111222' }))).status).toBe(400);
  });

  test('corregir la cuenta actualiza también al titular anotado; sigue exigiendo 18 años', async () => {
    await call('POST', 'family/members', FAMILY, { isSelf: true, emergency: null, photoConsent: false });
    const data = {
      firstName: 'Luz',
      lastName: 'Gómez',
      dni: '30111223',
      birthDate: '1991-05-10',
      address: 'Otra Calle 456',
      phone: '3515550109',
    };
    const res = await call('PUT', 'family/account', FAMILY, data);
    expect(res.status).toBe(200);
    expect(res.body.account).toMatchObject({ ...data, email: 'u10@example.com' });
    expect(res.body.members[0]).toMatchObject({ firstName: 'Luz', dni: '30111223', stageSlug: 'baqueanos' });
    expect(row(100).dniHash).toBe(dniHash('30111223'));
    const user = users.find((u) => u.id === FAMILY);
    expect(user.name).toBe('Luz');
    expect(user.datosRegistrado).not.toHaveProperty('dniHash');

    const minor = await call('PUT', 'family/account', FAMILY, { ...data, birthDate: '2008-06-11' });
    expect([minor.status, minor.body.errors[0].field]).toEqual([400, 'birthDate']);
    expect((await call('PUT', 'family/account', FAMILY, { ...data, birthDate: '2008-06-10' })).status).toBe(200);
  });

  test('corregir a un hijo nunca cambia su etapa', async () => {
    const { id } = await add();
    const res = await call(
      'PUT',
      `family/members/${id}`,
      FAMILY,
      child({ birthDate: '2012-01-01', stageSlug: 'soles', emergency: null })
    );
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ age: 14, stageSlug: 'horneros-pichones', emergency: null });
  });

  test('fotos: se autoriza, se retira y se vuelve a autorizar', async () => {
    const { id } = await add();
    const set = async (granted) =>
      (await call('PUT', `family/members/${id}/photo-consent`, FAMILY, { granted })).body;
    expect(await set(false)).toMatchObject({ photoConsentAt: null, photoConsentRevokedAt: null });
    expect(await set(true)).toMatchObject({ photoConsentAt: NOW.toISOString(), photoConsentRevokedAt: null });
    expect(row(id).photoTextsVersion).toBe(version);
    expect((await set(false)).photoConsentRevokedAt).toBe(NOW.toISOString());
    vi.setSystemTime(NOW.getTime() + 60_000);
    expect((await set(false)).photoConsentRevokedAt).toBe(NOW.toISOString());
    expect((await set(true)).photoConsentRevokedAt).toBeNull();
  });

  test('DNI repetido: 409 si está activo; de baja, se reactiva con su etapa e historial', async () => {
    const { id } = await add({ photoConsent: true });
    const repeated = await call('POST', 'family/members', FAMILY, child({ dni: '50111222' }));
    expect([repeated.status, repeated.body.code]).toEqual([409, 'ALREADY_ADDED']);

    await call('PUT', 'children/stage', ADMIN, { ids: [id], stageSlug: 'rastreadores' });
    const off = await call('POST', `family/members/${id}/deactivate`, FAMILY);
    expect(off.body.deactivatedAt).toBe(NOW.toISOString());
    for (const path of ['', '/health', '/photo-consent']) {
      expect((await call('PUT', `family/members/${id}${path}`, FAMILY, child())).status).toBe(404);
    }
    expect((await call('POST', `family/members/${id}/deactivate`, FAMILY)).status).toBe(404);

    const again = await call('POST', 'family/members', FAMILY, child({ firstName: 'Bruno Luis' }));
    expect(again.status).toBe(201);
    expect(again.body).toMatchObject({
      id,
      firstName: 'Bruno Luis',
      stageSlug: 'rastreadores',
      deactivatedAt: null,
      photoConsentRevokedAt: NOW.toISOString(),
    });
    expect(people).toHaveLength(1);
  });

  test('de baja se pueden retirar los permisos, pero no dar ni cambiar otra cosa', async () => {
    const { id } = await add({ photoConsent: true });
    const url = `family/members/${id}`;
    const saved = { health: health(), consent: true };
    await call('PUT', `${url}/health`, FAMILY, saved);
    await call('POST', `${url}/deactivate`, FAMILY);

    const before = people;
    for (const [method, path, body] of [
      ['PUT', '/photo-consent', { granted: true }],
      ['PUT', '/health', { ...saved, granted: false }],
      ['PUT', '', { ...child(), granted: false }],
      ['POST', '/deactivate', { granted: false }],
    ]) {
      expect((await call(method, url + path, FAMILY, body)).status).toBe(404);
    }
    expect((await call('PUT', `${url}/photo-consent`, OTHER, { granted: false })).status).toBe(404);
    expect((await call('DELETE', `${url}/health`, OTHER)).status).toBe(404);
    expect(people).toBe(before);

    const photos = await call('PUT', `${url}/photo-consent`, FAMILY, { granted: false });
    expect(photos.status).toBe(200);
    expect(photos.body).toMatchObject({
      photoConsentRevokedAt: NOW.toISOString(),
      deactivatedAt: NOW.toISOString(),
    });
    const gone = await call('DELETE', `${url}/health`, FAMILY);
    expect(gone.status).toBe(200);
    expect(gone.body).toMatchObject({ health: null, deactivatedAt: NOW.toISOString() });
    expect(row(id).fichaSalud).toBeNull();
  });

  test('corregir un DNI al de otro hijo es 409', async () => {
    await add();
    const { id } = await add({ dni: '50111223' });
    const res = await call('PUT', `family/members/${id}`, FAMILY, child());
    expect([res.status, res.body.code]).toEqual([409, 'ALREADY_ADDED']);
  });

  test('el tope de 10 se cumple con pedidos simultáneos, y reactivar no lo toca', async () => {
    const results = await Promise.all(
      Array.from({ length: 13 }, (_, i) =>
        call('POST', 'family/members', FAMILY, child({ dni: String(50000000 + i) }))
      )
    );
    expect(results.filter((r) => r.status === 201)).toHaveLength(10);
    expect(results.filter((r) => r.status === 409)).toHaveLength(3);
    expect(people).toHaveLength(10);

    await call('POST', `family/members/${people[0].publicId}/deactivate`, FAMILY);
    expect((await call('POST', 'family/members', FAMILY, child())).status).toBe(409);
    const dni = decrypt(people[0].dniEncrypted);
    expect((await call('POST', 'family/members', FAMILY, child({ dni }))).status).toBe(201);
  });
});

describe('ficha de salud', () => {
  test.each([
    [{ health: health() }, 'consent'],
    [{ health: health(), consent: false }, 'consent'],
    [{ health: health({ diet: undefined }), consent: true }, 'health.diet'],
    [{ health: health({ diet: { answer: '' } }), consent: true }, 'health.diet.answer'],
    [{ health: health({ diet: { answer: 'YES', detail: ' ' } }), consent: true }, 'health.diet.detail'],
    [{ health: health({ notes: 'a'.repeat(1001) }), consent: true }, 'health.notes'],
  ])('no se guarda si falta algo %#', async (body, field) => {
    const { id } = await add();
    const res = await call('PUT', `family/members/${id}/health`, FAMILY, body);
    expect(res.status).toBe(400);
    expect(res.body.errors.map((e) => e.field)).toEqual([field]);
    expect(row(id).fichaSalud).toBeNull();
  });

  test('se guarda cifrada, con fecha, versión y quién consintió; se borra al retirarlo', async () => {
    const { id } = await add();
    const url = `family/members/${id}/health`;
    const res = await call('PUT', url, FAMILY, { health: health(), consent: true, textsVersion: 'x' });
    expect(res.status).toBe(200);
    const stored = {
      ...health(),
      medication: { answer: 'TALK', detail: '' },
      insuranceNumber: '',
      emergencyInstructions: '',
      notes: '',
    };
    expect(res.body.health).toEqual(stored);
    expect(res.body.healthConsentAt).toBe(NOW.toISOString());

    const { dataEncrypted, ...rest } = row(id).fichaSalud;
    expect(rest).toEqual({
      integranteId: row(id).id,
      consentAt: NOW,
      textsVersion: version,
      consentBy: 'ADULTO',
      updatedAt: NOW,
    });
    expect(dataEncrypted).not.toMatch(/Maní|answer|Obra/);
    expect(JSON.parse(decrypt(dataEncrypted))).toEqual(stored);
    expect(logs.join('\n')).not.toMatch(/Maní|Obra/);

    const gone = await call('DELETE', url, FAMILY);
    expect(gone.body).toMatchObject({ health: null, healthUpdatedAt: null, healthConsentAt: null });
    expect(row(id).fichaSalud).toBeNull();
  });

  test('en la del titular consiente el titular', async () => {
    const self = { isSelf: true, emergency: null, photoConsent: false };
    const { id } = (await call('POST', 'family/members', FAMILY, self)).body;
    await call('PUT', `family/members/${id}/health`, FAMILY, { health: health(), consent: true });
    expect(row(id).fichaSalud.consentBy).toBe('TITULAR');
  });
});

describe('etapa por edad', () => {
  test.each([
    [7, null],
    [8, 'horneros-pichones'],
    [9, 'horneros-pichones'],
    [10, 'caminantes-chispistas'],
    [11, 'pioneros-fuegos'],
    [13, 'pioneros-fuegos'],
    [14, 'rastreadores'],
    [16, 'rastreadores'],
    [17, 'baqueanos'],
    [18, 'baqueanos'],
  ])('con %i años cumplidos hoy: %s; un día antes, la de un año menos', async (age, stageSlug) => {
    const { stageForAge } = require('../../shared/stages');
    const birthDate = `${2026 - age}-06-10`;
    // 23:30 del 9 de junio en Córdoba, que en UTC ya es el 10.
    vi.setSystemTime(new Date('2026-06-10T02:30:00Z'));
    expect(await add({ birthDate, dni: '50000001' })).toMatchObject({
      age: age - 1,
      stageSlug: stageForAge(age - 1)?.slug ?? null,
    });
    vi.setSystemTime(new Date('2026-06-10T03:00:00Z'));
    expect(await add({ birthDate, dni: '50000002' })).toMatchObject({ age, stageSlug });
  });

  test('nadie queda en Soles por edad', async () => {
    const { stageForAge } = require('../../shared/stages');
    for (let age = 0; age <= 110; age++) expect(stageForAge(age)?.slug).not.toBe('soles');
  });
});

describe('panel', () => {
  async function seed() {
    const hornero = await add();
    const rastreador = await add({ firstName: 'Zoe', dni: '45111222', birthDate: '2012-01-01' });
    const small = await add({ firstName: 'Ana', dni: '56111222', birthDate: '2020-01-01' });
    await call('PUT', `family/members/${hornero.id}/health`, FAMILY, { health: health(), consent: true });
    return { hornero, rastreador, small };
  }

  test('el coordinador ve solo su etapa, y la lista no trae DNI ni detalle de salud', async () => {
    const { hornero, rastreador, small } = await seed();
    const res = await call('POST', 'children/search', HORNEROS, {});
    expect(res.body).toEqual({
      items: [
        {
          id: hornero.id,
          firstName: 'Bruno',
          lastName: 'Pérez',
          age: 9,
          stageSlug: 'horneros-pichones',
          isSelf: false,
          responsible: { firstName: 'Lucía', lastName: 'Pérez', phone: '3515550101', relationship: 'MADRE' },
          flags: { allergies: true, medication: false, talk: true, noHealth: false },
        },
      ],
      total: 1,
    });
    expect(res.text).not.toMatch(/50111222|Maní|Obra|dni/i);

    for (const stageSlug of ['rastreadores', 'none']) {
      expect((await call('POST', 'children/search', HORNEROS, { stageSlug })).status).toBe(403);
      expect((await call('POST', 'children/print', HORNEROS, { stageSlug })).status).toBe(403);
    }
    for (const id of [rastreador.id, small.id, publicIdOf(999)]) {
      const other = await call('GET', `children/${id}`, HORNEROS);
      expect([other.status, other.body]).toEqual([404, { message: 'Persona no encontrada' }]);
    }
  });

  test('el coordinador ve DNI y salud en la ficha de su etapa, sin dirección, y se audita', async () => {
    const { hornero } = await seed();
    const res = await call('GET', `children/${hornero.id}`, HORNEROS);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      dni: '50111222',
      birthDate: '2017-03-04',
      emergency: { name: 'Tía Inventada', relationship: 'Tía', phone: '3515550202' },
      responsible: { email: 'u10@example.com', phone: '3515550101' },
      health: { allergies: { answer: 'YES', detail: 'Maní\nPolen' } },
      healthUpdatedAt: NOW.toISOString(),
    });
    for (const key of ['familyId', 'possibleDuplicate', 'suggestedStageSlug', 'deactivatedAt', 'address']) {
      expect(res.body).not.toHaveProperty(key);
    }
    expect(res.text).not.toMatch(/Calle|dniHash|Encrypted/);
    expect(res.text).not.toContain(row(hornero.id).dniHash);
    const out = logs.join('\n');
    expect(out).toContain('"action":"child.view"');
    expect(out).toContain(`"childId":${row(hornero.id).id}`);
    expect(out).not.toMatch(/Bruno|Pérez|50111222|Maní|@example/);
  });

  test('una persona de baja desaparece para el coordinador; el ADMIN la encuentra', async () => {
    const { hornero } = await seed();
    expect((await call('POST', `children/${hornero.id}/deactivate`, ADMIN)).body).toEqual({ ok: true });
    expect((await call('POST', `children/${hornero.id}/deactivate`, ADMIN)).status).toBe(404);
    const inactive = { status: 'inactive' };
    expect((await call('POST', 'children/search', HORNEROS, inactive)).body.total).toBe(0);
    expect((await call('GET', `children/${hornero.id}`, HORNEROS)).status).toBe(404);
    expect((await call('POST', 'children/print', HORNEROS, {})).body.items).toEqual([]);
    const admin = await call('POST', 'children/search', ADMIN, inactive);
    expect(admin.body.items).toMatchObject([{ id: hornero.id, deactivatedAt: NOW.toISOString() }]);
  });

  test('imprimir trae DNI y contactos, sin salud', async () => {
    await seed();
    const res = await call('POST', 'children/print', HORNEROS, {});
    expect(res.body.items).toEqual([
      {
        id: publicIdOf(100),
        firstName: 'Bruno',
        lastName: 'Pérez',
        dni: '50111222',
        age: 9,
        responsible: { firstName: 'Lucía', lastName: 'Pérez', phone: '3515550101', relationship: 'MADRE' },
        emergency: { name: 'Tía Inventada', relationship: 'Tía', phone: '3515550202' },
      },
    ]);
    expect(logs.join('\n')).toContain('"action":"children.print"');
  });

  test('el ADMIN filtra por etapa y busca; se ordena por apellido y nombre', async () => {
    const { small } = await seed();
    await add({ firstName: 'Eva', lastName: 'Álvarez', dni: '50999888' });
    const search = async (body) =>
      (await call('POST', 'children/search', ADMIN, body)).body.items.map((c) => c.firstName);
    expect(await search({})).toEqual(['Eva', 'Ana', 'Bruno', 'Zoe']);
    expect(await search({ stageSlug: 'none' })).toEqual(['Ana']);
    expect(await search({ stageSlug: 'rastreadores' })).toEqual(['Zoe']);
    expect(await search({ q: 'pérez  bru' })).toEqual(['Bruno']);
    expect((await call('POST', 'children/search', ADMIN, { stageSlug: 'x' })).status).toBe(400);
    expect((await call('GET', `children/${small.id}`, ADMIN)).status).toBe(200);
  });

  test('el ADMIN ve cuántos hay en cada etapa, sin importar cuál esté mirando', async () => {
    const { small } = await seed();
    await call('POST', `children/${small.id}/deactivate`, ADMIN);
    const counts = async (body) => (await call('POST', 'children/search', ADMIN, body)).body.counts;
    const active = { 'horneros-pichones': 1, rastreadores: 1 };
    expect(await counts({})).toEqual(active);
    expect(await counts({ stageSlug: 'rastreadores' })).toEqual(active);
    expect(await counts({ status: 'inactive' })).toEqual({ none: 1 });
  });

  test('una ficha ilegible no tira abajo la lista y pide hablar con la familia', async () => {
    const { hornero } = await seed();
    row(hornero.id).fichaSalud.dataEncrypted = 'a.b.c';
    row(hornero.id).dniEncrypted = 'a.b.c';
    const list = await call('POST', 'children/search', HORNEROS, {});
    expect(list.body.items[0].flags).toEqual({
      allergies: false,
      medication: false,
      talk: true,
      noHealth: false,
    });
    const card = await call('GET', `children/${hornero.id}`, HORNEROS);
    expect(card.body).toMatchObject({ dni: null, health: null, healthUpdatedAt: NOW.toISOString() });
    expect((await call('GET', 'family', FAMILY)).body.members).toHaveLength(3);
  });

  test('"Posible repetido" lo ve solo el ADMIN, y a la familia no se le dice nada', async () => {
    const mine = await add();
    const theirs = await call('POST', 'family/members', OTHER, child({ relationship: 'PADRE' }));
    expect(theirs.status).toBe(201);
    expect(theirs.text).not.toMatch(/duplicate|repetid/i);
    await add({ dni: '50999888', lastName: 'Zeta' });

    const admin = await call('POST', 'children/search', ADMIN, {});
    expect(admin.body.items.map((c) => [c.familyId, c.possibleDuplicate])).toEqual([
      [publicIdOf(FAMILY), true],
      [publicIdOf(OTHER), true],
      [publicIdOf(FAMILY), false],
    ]);
    expect(admin.text).not.toContain(row(mine.id).dniHash);
    expect((await call('POST', 'children/search', HORNEROS, {})).text).not.toContain('possibleDuplicate');
  });

  test('avisa cuando le corresponde otra etapa, salvo en Soles', async () => {
    const { id } = await add();
    const suggested = async () => (await call('GET', `children/${id}`, ADMIN)).body.suggestedStageSlug;
    expect(await suggested()).toBeNull();
    vi.setSystemTime(new Date('2027-03-04T12:00:00Z'));
    expect(await suggested()).toBe('caminantes-chispistas');
    expect(row(id).stageSlug).toBe('horneros-pichones');
    await call('PUT', 'children/stage', ADMIN, { ids: [id], stageSlug: 'soles' });
    expect(await suggested()).toBeNull();
    await call('PUT', 'children/stage', ADMIN, { ids: [id], stageSlug: null });
    expect(await suggested()).toBe('caminantes-chispistas');
  });

  test('pasar a Soles es todo o nada', async () => {
    const a = await add({ birthDate: '2008-01-01', dni: '48000001' });
    const b = await add({ birthDate: '2008-01-01', dni: '48000002' });
    const move = (ids) => call('PUT', 'children/stage', ADMIN, { ids, stageSlug: 'soles' });

    expect((await move([a.id, publicIdOf(999)])).status).toBe(404);
    await call('POST', `children/${b.id}/deactivate`, ADMIN);
    expect((await move([a.id, b.id])).status).toBe(404);
    expect(row(a.id).stageSlug).toBe('baqueanos');
    expect(logs.join('\n')).not.toContain('child.stage.change');

    const c = await add({ birthDate: '2008-01-01', dni: '48000003' });
    expect((await move([a.id, c.id, a.id])).body).toEqual({ updated: 2 });
    expect([row(a.id).stageSlug, row(c.id).stageSlug]).toEqual(['soles', 'soles']);
    expect(logs.join('\n')).toContain(
      `"action":"child.stage.change","userId":1,"userRole":"ADMIN"`
    );
    for (const body of [{ ids: [], stageSlug: 'soles' }, { ids: [a.id] }, { ids: [a.id], stageSlug: 'x' }]) {
      expect((await call('PUT', 'children/stage', ADMIN, body)).status).toBe(400);
    }
  });

  test('el ADMIN elimina', async () => {
    const { id } = await add();
    expect((await call('DELETE', `children/${id}`, ADMIN)).body).toEqual({ ok: true });
    expect(people).toEqual([]);
    expect((await call('DELETE', `children/${id}`, ADMIN)).status).toBe(404);
    expect(logs.join('\n')).toContain('"action":"child.delete"');
  });
});

describe('identidad verificada', () => {
  const setIdentity = (data) =>
    (identities = identities.map((v) => (v.userId === FAMILY ? { ...v, ...data } : v)));
  const accountData = {
    firstName: 'Lucía',
    lastName: 'Pérez',
    dni: '30111222',
    birthDate: '1990-05-10',
    address: 'Calle Inventada 123',
    phone: '3515550101',
  };
  const saveAccount = (over) => call('PUT', 'family/account', FAMILY, { ...accountData, ...over });

  test.each([[null], ['FALTA'], ['OTRA_FOTO']])('con estado %s no se puede agregar', async (status) => {
    if (status) setIdentity({ status });
    else identities = [];
    const { body } = await call('GET', 'family', FAMILY);
    expect(body.identity.status).toBe(status ?? 'FALTA');
    expect(body.account).toMatchObject({ canEnroll: true, canAdd: false });
    const res = await call('POST', 'family/members', FAMILY, child());
    expect([res.status, res.body.code]).toEqual([403, 'IDENTITY_REQUIRED']);
    expect(people).toEqual([]);
  });

  test('en revisión se anota, pero el coordinador no lo ve y no va a la planilla', async () => {
    setIdentity({ status: 'EN_REVISION', decidedAt: null });
    const { id, approved } = await add();
    expect(approved).toBe(false);
    expect((await call('POST', 'children/search', HORNEROS, {})).body).toEqual({ items: [], total: 0 });
    expect((await call('GET', `children/${id}`, HORNEROS)).status).toBe(404);
    for (const who of [HORNEROS, ADMIN]) {
      expect((await call('POST', 'children/print', who, {})).body.items).toEqual([]);
    }
    const admin = await call('POST', 'children/search', ADMIN, {});
    expect(admin.body.items).toMatchObject([{ id, approved: false }]);
    expect((await call('GET', `children/${id}`, ADMIN)).body.approved).toBe(false);

    await call('PUT', `family/members/${id}/health`, FAMILY, { health: health(), consent: true });
    await call('PUT', 'children/stage', ADMIN, { ids: [id], stageSlug: 'soles' });
    await call('DELETE', `children/${id}`, ADMIN);
    expect(sheets.markSheets).not.toHaveBeenCalled();
    expect(sheets.flushSheets).not.toHaveBeenCalled();
  });

  test('al reactivar conserva la aprobación; sin aprobar, la da la cuenta verificada', async () => {
    const { id } = await add();
    await call('POST', `family/members/${id}/deactivate`, FAMILY);
    vi.setSystemTime(NOW.getTime() + 60_000);
    setIdentity({ status: 'EN_REVISION' });
    expect((await add()).approved).toBe(true);
    expect(row(id).approvedAt).toEqual(NOW);

    const other = await add({ dni: '50111223' });
    expect(other.approved).toBe(false);
    await call('POST', `family/members/${other.id}/deactivate`, FAMILY);
    setIdentity({ status: 'VERIFICADA' });
    expect((await add({ dni: '50111223' })).approved).toBe(true);
  });

  describe('la aprobación no pasa a otra persona', () => {
    const SHEETS = [
      'horneros-pichones:asistencia:2026',
      'horneros-pichones:chicos',
      'horneros-pichones:inscripciones',
      'resumen',
    ];
    const self = { isSelf: true, emergency: null, photoConsent: false };
    const lastMarked = () => sheets.markSheets.mock.calls.at(-1)[1];

    test('chico: con otro DNI y la cuenta sin verificar, vuelve a esperar', async () => {
      const { id } = await add();
      const sibling = await add({ dni: '50111333' });
      await saveAccount({ dni: '30111223' });
      const url = `family/members/${id}`;

      const renamed = await call('PUT', url, FAMILY, child({ firstName: 'Luis', birthDate: '2017-03-05' }));
      expect(renamed.body.approved).toBe(true);

      sheets.markSheets.mockClear();
      const other = await call('PUT', url, FAMILY, child({ firstName: 'Otra', dni: '50111444' }));
      expect([other.status, other.body.approved]).toEqual([200, false]);
      expect(lastMarked()).toEqual(SHEETS);
      expect(sheets.flushSheets).toHaveBeenCalled();
      expect((await call('GET', `children/${id}`, HORNEROS)).status).toBe(404);
      expect((await call('GET', `children/${sibling.id}`, HORNEROS)).status).toBe(200);

      // Volver al DNI anterior no la devuelve.
      expect((await call('PUT', url, FAMILY, child())).body.approved).toBe(false);
    });

    test('chico: con la cuenta verificada, corregir el DNI no la quita', async () => {
      const { id } = await add();
      const res = await call('PUT', `family/members/${id}`, FAMILY, child({ dni: '50111444' }));
      expect(res.body.approved).toBe(true);
      expect(row(id).approvedAt).toEqual(NOW);
    });

    test('adulto anotado: la pierde si cambia su DNI, no si corrige el nombre', async () => {
      const { id } = (await call('POST', 'family/members', FAMILY, self)).body;
      const kid = await add();
      await call('PUT', 'children/stage', ADMIN, { ids: [id], stageSlug: 'soles' });
      const approvedOf = (res, who) => res.body.members.find((m) => m.id === who).approved;
      expect(approvedOf(await saveAccount({ firstName: 'Luz' }), id)).toBe(true);

      sheets.markSheets.mockClear();
      const res = await saveAccount({ firstName: 'Luz', dni: '30111223' });
      expect(approvedOf(res, id)).toBe(false);
      expect(approvedOf(res, kid.id)).toBe(true);
      expect(lastMarked()).toEqual(['resumen', 'soles:asistencia:2026', 'soles:chicos', 'soles:inscripciones']);
    });

    test('adulto de baja que vuelve con otro DNI: espera la verificación', async () => {
      const { id } = (await call('POST', 'family/members', FAMILY, self)).body;
      await call('POST', `family/members/${id}/deactivate`, FAMILY);
      await saveAccount({ dni: '30111223' });
      setIdentity({ status: 'EN_REVISION', method: 'EN_PERSONA' });
      const back = await call('POST', 'family/members', FAMILY, self);
      expect([back.status, back.body.id, back.body.approved]).toEqual([201, id, false]);
    });

    test('al reincorporar, la fila aprobada con otro DNI no conserva la aprobación', async () => {
      const { id } = (await call('POST', 'family/members', FAMILY, self)).body;
      await call('POST', `family/members/${id}/deactivate`, FAMILY);
      Object.assign(row(id), { dniHash: dniHash('30999999') });
      setIdentity({ status: 'EN_REVISION', method: 'EN_PERSONA' });
      sheets.markSheets.mockClear();
      expect((await call('POST', 'family/members', FAMILY, self)).body.approved).toBe(false);
      expect(lastMarked()).toContain('baqueanos:asistencia:2026');
    });
  });

  test('celular, dirección o guardar sin cambios no reinician la verificación', async () => {
    photos = [FAMILY];
    expect((await saveAccount()).status).toBe(200);
    expect((await saveAccount({ phone: '3515550107', address: 'Otra Calle 456' })).status).toBe(200);
    expect(identityOf(FAMILY)).toMatchObject({ status: 'VERIFICADA', version: 2 });
    expect(photos).toEqual([FAMILY]);
  });

  test.each([
    [{ firstName: 'Luz' }],
    [{ lastName: 'Gómez' }],
    [{ dni: '30111223' }],
    [{ birthDate: '1990-05-11' }],
  ])('cambiar %o la reinicia; los ya aprobados siguen', async (change) => {
    photos = [FAMILY];
    const { id } = await add();
    const res = await saveAccount(change);
    expect(res.body.identity.status).toBe('FALTA');
    expect(res.body.account.canAdd).toBe(false);
    expect(res.body.members[0].approved).toBe(true);
    expect(identityOf(FAMILY)).toMatchObject({ changedAt: NOW, version: 3 });
    expect(photos).toEqual([]);
    expect((await call('GET', `children/${id}`, HORNEROS)).status).toBe(200);
  });

  test('si los datos nuevos chocan con otra persona, la verificación queda como estaba', async () => {
    await add();
    await call('POST', 'family/members', FAMILY, { isSelf: true, emergency: null, photoConsent: false });
    expect((await saveAccount({ dni: '50111222' })).status).toBe(409);
    expect(identityOf(FAMILY).status).toBe('VERIFICADA');
  });

  test('un DNI del adulto ilegible no rompe nada y se corrige guardando los datos', async () => {
    users.find((u) => u.id === FAMILY).datosRegistrado.dniEncrypted = 'a.b.c';
    const mine = await call('GET', 'family', FAMILY);
    expect([mine.status, mine.body.account.dni]).toEqual([200, null]);
    const { id } = await add();
    expect((await call('PUT', `family/members/${id}`, FAMILY, child())).status).toBe(200);
    const self = { isSelf: true, emergency: null, photoConsent: false };
    expect((await call('POST', 'family/members', FAMILY, self)).status).toBe(409);
    expect(logs.join('\n')).toContain(`[cuenta ${FAMILY}]`);

    const fixed = await saveAccount();
    expect(fixed.body.account.dni).toBe('30111222');
    // No se puede saber si es el mismo que se verificó.
    expect(fixed.body.identity.status).toBe('FALTA');
  });

  test('con el registro cerrado no se agrega ni se carga salud; lo demás sigue', async () => {
    const { id } = await add({ photoConsent: true });
    const open = legal.registroAbierto;
    legal.registroAbierto = false;
    delete process.env.LEGAL_DATOS_DE_PRUEBA;
    try {
      for (const res of [
        await call('POST', 'family/members', FAMILY, child({ dni: '50111223' })),
        await call('PUT', `family/members/${id}/health`, FAMILY, { health: health(), consent: true }),
      ]) {
        expect(res.status).toBe(403);
        expect(res.body).toEqual({
          code: 'REGISTRATION_CLOSED',
          message: 'El registro todavía no está abierto.',
        });
      }
      for (const [method, path, body] of [
        ['GET', ''],
        ['PUT', '/account', accountData],
        ['PUT', `/members/${id}`, child()],
        ['PUT', `/members/${id}/photo-consent`, { granted: false }],
        ['DELETE', `/members/${id}/health`],
        ['POST', `/members/${id}/deactivate`],
      ]) {
        expect((await call(method, `family${path}`, FAMILY, body)).status).toBe(200);
      }
    } finally {
      legal.registroAbierto = open;
      process.env.LEGAL_DATOS_DE_PRUEBA = '1';
    }
  });

  describe('planilla', () => {
    const HOJAS = ['horneros-pichones:chicos', 'horneros-pichones:inscripciones', 'resumen'];
    const ATTENDANCE = 'horneros-pichones:asistencia:2026';
    const marked = async (action) => {
      sheets.markSheets.mockClear();
      sheets.flushSheets.mockClear();
      expect((await action()).status).toBeLessThan(300);
      expect(sheets.flushSheets).toHaveBeenCalledTimes(sheets.markSheets.mock.calls.length);
      return sheets.markSheets.mock.calls[0]?.[1] ?? null;
    };

    test('marca las hojas que toca cada cambio', async () => {
      const all = [ATTENDANCE, ...HOJAS];
      expect(await marked(() => call('POST', 'family/members', FAMILY, child()))).toEqual(all);
      const url = `family/members/${publicIdOf(100)}`;
      lists = [{ ids: [100], stageSlug: 'rastreadores', date: new Date('2025-05-10') }];
      const past = 'rastreadores:asistencia:2025';
      expect(await marked(() => call('PUT', url, FAMILY, child()))).toEqual([...all, past].sort());
      const saved = { health: health(), consent: true };
      expect(await marked(() => call('PUT', `${url}/health`, FAMILY, saved))).toEqual(HOJAS);
      expect(await marked(() => call('DELETE', `${url}/health`, FAMILY))).toEqual(HOJAS);
      const photo = { granted: true };
      expect(await marked(() => call('PUT', `${url}/photo-consent`, FAMILY, photo))).toEqual(HOJAS);

      expect(await marked(() => saveAccount())).toBeNull();
      expect(await marked(() => saveAccount({ address: 'Otra Calle 456' }))).toBeNull();
      expect(await marked(() => saveAccount({ phone: '3515550107' }))).toEqual(HOJAS);

      const stage = { ids: [publicIdOf(100)], stageSlug: null };
      expect(await marked(() => call('PUT', 'children/stage', ADMIN, stage))).toEqual(
        [...all, past, 'sin-etapa'].sort()
      );
      expect(await marked(() => call('POST', `${url}/deactivate`, FAMILY))).toEqual(
        [past, 'resumen', 'sin-etapa'].sort()
      );
      expect(await marked(() => call('DELETE', `children/${publicIdOf(100)}`, ADMIN))).toEqual(
        [past, 'resumen', 'sin-etapa'].sort()
      );
    });

    test('la baja del ADMIN marca; un cambio que se deshace no llega a Google', async () => {
      const { id } = await add();
      sheets.flushSheets.mockClear();
      const stage = { ids: [id, publicIdOf(999)], stageSlug: 'soles' };
      expect((await call('PUT', 'children/stage', ADMIN, stage)).status).toBe(404);
      expect(sheets.flushSheets).not.toHaveBeenCalled();
      expect(await marked(() => call('POST', `children/${id}/deactivate`, ADMIN))).toContain(ATTENDANCE);
    });

    test('si Google falla, el cambio queda guardado y se responde igual', async () => {
      sheets.flushSheets.mockRejectedValue(new Error('Bruno Pérez'));
      expect((await call('POST', 'family/members', FAMILY, child())).status).toBe(201);
      expect(people).toHaveLength(1);
      expect(logs.join('\n')).toContain('[planilla]');
      expect(logs.join('\n')).not.toContain('Bruno');
    });
  });
});
