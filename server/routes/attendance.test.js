const express = require('express');
const cookieParser = require('cookie-parser');

process.env.JWT_SECRET = 'x'.repeat(40);

const { signAccessToken } = require('../utils/tokens');
const { publicIdOf, numericIds } = require('../testing/publicIds');

const USERS = {
  ADMIN: { id: 1, role: 'ADMIN', stageSlug: null },
  EDITOR: { id: 2, role: 'EDITOR', stageSlug: null },
  COORDINATOR: { id: 3, role: 'COORDINATOR', stageSlug: 'rastreadores' },
  OTHER: { id: 4, role: 'COORDINATOR', stageSlug: 'baqueanos' },
  MEMBER: { id: 10, role: 'MEMBER', stageSlug: 'rastreadores' },
};
const userById = (publicId) => Object.values(USERS).find((u) => publicIdOf(u.id) === publicId);

let db;
const same = (a, b) => a.getTime() === b.getTime();
const dbError = (code) => Object.assign(new Error('Lucía Pérez'), { code });
const inRange = (date, w) =>
  w.in ? w.in.some((d) => same(d, date)) : date >= w.gte && date <= w.lte;
const people = (where) =>
  db.people.filter(
    (p) =>
      p.stageSlug === where.stageSlug &&
      p.deactivatedAt === where.deactivatedAt &&
      (!where.approvedAt || p.approvedAt) &&
      (!where.createdAt || p.createdAt < where.createdAt.lt)
  );
const findList = ({ stageSlug, date }) =>
  db.lists.find((l) => l.stageSlug === stageSlug && same(l.date, date));

const prisma = {
  jtiAccesoRevocado: { findUnique: async () => null },
  usuario: {
    findUnique: async ({ where }) => ({
      ...userById(where.publicId),
      email: 'u@example.com',
      name: `Cuenta ${userById(where.publicId).id}`,
      tokenVersion: 0,
    }),
  },
  integrante: {
    findMany: vi.fn(async ({ where, select }) =>
      people(where).map((p) => ({
        ...p,
        asistencias: db.marks.filter((m) => {
          const date = select.asistencias?.where.date;
          return m.integranteId === p.id && date && (date.in ? inRange(m.date, date) : same(m.date, date));
        }),
      }))
    ),
  },
  listaAsistencia: {
    findUnique: vi.fn(async ({ where }) => {
      const list = findList(where.stageSlug_date);
      return list ? { ...list, guardadaPor: { name: `Cuenta ${list.savedById}` } } : null;
    }),
    findMany: vi.fn(async ({ where }) =>
      db.lists.filter((l) => l.stageSlug === where.stageSlug && inRange(l.date, where.date))
    ),
    // Como el índice único (etapa, fecha).
    create: vi.fn(async ({ data }) => {
      if (findList(data)) throw dbError('P2002');
      db.lists.push({ id: db.lists.length + 1, version: 1, ...data });
    }),
    updateMany: vi.fn(async ({ where, data }) => {
      const list = findList(where);
      if (list?.version !== where.version) return { count: 0 };
      Object.assign(list, data, { version: list.version + 1 });
      return { count: 1 };
    }),
  },
  asistencia: {
    count: vi.fn(
      async ({ where }) =>
        db.marks.filter(
          (m) => same(m.date, where.date) && where.integranteId.in.includes(m.integranteId)
        ).length
    ),
    deleteMany: vi.fn(async ({ where }) => {
      db.marks = db.marks.filter(
        (m) => !(same(m.date, where.date) && where.integranteId.in.includes(m.integranteId))
      );
    }),
    createMany: vi.fn(async ({ data }) => {
      for (const row of data) {
        if (db.marks.some((m) => m.integranteId === row.integranteId && same(m.date, row.date))) {
          throw dbError('P2002');
        }
        db.marks.push(row);
      }
    }),
    groupBy: vi.fn(async ({ where }) => {
      const ids = people(where.integrante).map((p) => p.id);
      const groups = {};
      for (const m of db.marks) {
        if (!ids.includes(m.integranteId) || !inRange(m.date, where.date)) continue;
        const key = `${m.integranteId}-${m.present}`;
        groups[key] ??= { integranteId: m.integranteId, present: m.present, _count: { _all: 0 } };
        groups[key]._count._all += 1;
      }
      return Object.values(groups);
    }),
  },
  $transaction: vi.fn(async (work) => {
    const before = structuredClone(db);
    try {
      return await work(prisma);
    } catch (err) {
      db = before;
      throw err;
    }
  }),
};
globalThis.__batallonPrisma = prisma;

const person = (id, extra) => ({
  id,
  publicId: publicIdOf(id),
  firstName: 'Lucía',
  lastName: 'Pérez',
  birthDate: new Date('2011-01-10'),
  stageSlug: 'rastreadores',
  deactivatedAt: null,
  approvedAt: new Date('2026-03-01T12:00:00Z'),
  createdAt: new Date('2026-03-01T12:00:00Z'),
  ...extra,
});

let server;
let base;
let logs;

async function call(method, path, who, body) {
  const id = USERS[who]?.id;
  const res = await fetch(`${base}/api/attendance${path}`, {
    method,
    headers: {
      ...(body && { 'Content-Type': 'application/json' }),
      ...(id && { Cookie: `b11_access=${signAccessToken({ publicId: publicIdOf(id), tokenVersion: 0 }, `j${id}`)}` }),
    },
    body: body && JSON.stringify(body),
  });
  const json = await res.json();
  expect(numericIds(json)).toEqual([]);
  return { status: res.status, body: json };
}
const save = (body, who = 'COORDINATOR') => call('PUT', '', who, body);
const entries = (...marks) => marks.map(([id, present]) => ({ id: publicIdOf(id), present }));
const setNow = (iso) => vi.setSystemTime(new Date(iso));

beforeAll(async () => {
  const app = express();
  app.use(cookieParser(), express.json());
  app.use('/api/attendance', require('./attendance'));
  app.use(require('../middleware/errorHandler'));
  await new Promise((r) => (server = app.listen(0, '127.0.0.1', r)));
  base = `http://127.0.0.1:${server.address().port}`;
});
afterAll(() => server.close());
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  setNow('2026-06-10T15:00:00Z'); // miércoles; el último sábado es el 6
  db = {
    people: [
      person(1),
      person(2),
      person(3, { stageSlug: 'baqueanos' }),
      person(4, { deactivatedAt: new Date('2026-05-01T12:00:00Z') }),
    ],
    lists: [],
    marks: [],
  };
  logs = [];
  for (const m of ['log', 'error']) {
    vi.spyOn(console, m).mockImplementation((...args) => logs.push(require('util').inspect(args)));
  }
  vi.clearAllMocks();
});
afterEach(() => vi.useRealTimers());

const FIRST = { date: '2026-06-06', version: 0, entries: entries([1, true], [2, false]) };

describe('permisos', () => {
  test.each([
    ['GET', '?stageSlug=rastreadores'],
    ['GET', '/history?stageSlug=rastreadores&month=2026-06'],
    ['PUT', '', { ...FIRST, stageSlug: 'rastreadores' }],
  ])('%s %s: sin sesión 401; MEMBER, EDITOR y coordinador de otra etapa 403', async (m, path, body) => {
    expect((await call(m, path, undefined, body)).status).toBe(401);
    for (const who of ['MEMBER', 'EDITOR', 'OTHER']) {
      expect((await call(m, path, who, body)).status).toBe(403);
    }
    expect(prisma.integrante.findMany).not.toHaveBeenCalled();
    expect(db.lists).toEqual([]);
    expect((await call(m, path, 'COORDINATOR', body)).status).toBe(200);
  });

  test('el coordinador no necesita mandar la etapa: es la de su sesión', async () => {
    const list = (await call('GET', '', 'OTHER')).body;
    expect(list.stageSlug).toBe('baqueanos');
    expect(list.items.map((p) => p.id)).toEqual([3].map(publicIdOf));
    const history = (await call('GET', '/history?month=2026-06', 'OTHER')).body;
    expect(history.items.map((p) => p.id)).toEqual([3].map(publicIdOf));
  });

  test('no puede guardar a alguien de otra etapa', async () => {
    const res = await save({ ...FIRST, entries: entries([1, true], [2, true], [3, true]) });
    expect(res.status).toBe(409);
    expect(res.body.current.items.map((p) => p.id)).toEqual([1, 2].map(publicIdOf));
    expect(db).toMatchObject({ lists: [], marks: [] });
  });

  test('el ADMIN debe elegir una etapa que exista', async () => {
    for (const path of ['', '?stageSlug=', '?stageSlug=otra', '/history?month=2026-06']) {
      const res = await call('GET', path, 'ADMIN');
      expect(res.status).toBe(400);
      expect(res.body.errors[0].field).toBe('stageSlug');
    }
    expect((await save(FIRST, 'ADMIN')).status).toBe(400);
    expect((await save({ ...FIRST, stageSlug: 'rastreadores' }, 'ADMIN')).status).toBe(200);
  });
});

describe('fechas en hora de Córdoba', () => {
  test.each([
    ['viernes 23:59', '2026-06-06T02:59:00Z', '2026-05-30', 400],
    ['sábado 00:00', '2026-06-06T03:00:00Z', '2026-06-06', 200],
    ['sábado 22:30, ya domingo en UTC', '2026-06-07T01:30:00Z', '2026-06-06', 200],
    ['domingo 00:00', '2026-06-07T03:00:00Z', '2026-06-06', 200],
  ])('%s', async (_name, now, last, status) => {
    setNow(now);
    expect((await call('GET', '', 'COORDINATOR')).body).toMatchObject({
      date: last,
      lastSaturday: last,
    });
    expect((await save(FIRST)).status).toBe(status);
  });

  test.each(['2026-06-13', '2026-06-05', '2026-06-07', '2026-02-30', 'ayer', '0001-01-06', null])(
    'rechaza %s sin guardar nada',
    async (date) => {
      const res = await save({ ...FIRST, date });
      expect(res.status).toBe(400);
      expect(res.body.errors).toEqual([{ field: 'date', message: expect.any(String) }]);
      expect((await call('GET', `?date=${date}`, 'COORDINATOR')).status).toBe(400);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    }
  );

  test('quien espera la verificación de su cuenta no figura en la lista ni en el historial', async () => {
    db.people[1].approvedAt = null;
    expect((await call('GET', '', 'COORDINATOR')).body.items.map((p) => p.id)).toEqual([1].map(publicIdOf));
    expect((await save(FIRST)).status).toBe(409);
    const history = (await call('GET', '/history?month=2026-06', 'COORDINATOR')).body;
    expect(history.items.map((p) => p.id)).toEqual([1].map(publicIdOf));
  });

  test('integra la lista quien se anotó hasta ese día', async () => {
    db.people = [
      person(1, { createdAt: new Date('2026-06-07T02:59:59Z') }), // sábado 23:59
      person(2, { createdAt: new Date('2026-06-07T03:00:00Z') }), // domingo 00:00
    ];
    const { body } = await call('GET', '?date=2026-06-06', 'COORDINATOR');
    expect(body.items.map((p) => p.id)).toEqual([1].map(publicIdOf));
  });
});

describe('guardar', () => {
  test('distingue ausente de lista no tomada', async () => {
    const before = (await call('GET', '', 'COORDINATOR')).body;
    expect(before).toMatchObject({ taken: false, version: 0, savedAt: null, savedBy: null });
    expect(before.items.map((p) => p.present)).toEqual([null, null]);

    const { status, body } = await save(FIRST);
    expect(status).toBe(200);
    expect(body).toEqual({
      stageSlug: 'rastreadores',
      date: '2026-06-06',
      lastSaturday: '2026-06-06',
      taken: true,
      version: 1,
      savedAt: '2026-06-10T15:00:00.000Z',
      savedBy: 'Cuenta 3',
      items: [
        { id: publicIdOf(1), firstName: 'Lucía', lastName: 'Pérez', age: 15, present: true },
        { id: publicIdOf(2), firstName: 'Lucía', lastName: 'Pérez', age: 15, present: false },
      ],
    });
    expect((await call('GET', '', 'COORDINATOR')).body).toEqual(body);
  });

  test('repetir no duplica, y corregir cambia la marca', async () => {
    await save(FIRST);
    const again = await save({ ...FIRST, version: 1 });
    expect(again.body.version).toBe(2);
    await save({ ...FIRST, version: 2, entries: entries([1, false], [2, false]) });
    expect(db.lists).toHaveLength(1);
    expect(db.marks.map((m) => [m.integranteId, m.present])).toEqual([[1, false], [2, false]]);
  });

  test.each([
    ['dos listas nuevas', 0],
    ['dos correcciones', 1],
  ])('%s sobre la misma versión: la segunda recibe 409 y no pisa nada', async (_name, version) => {
    if (version) await save(FIRST);
    const first = await save({ ...FIRST, version, entries: entries([1, true], [2, true]) });
    const second = await save(
      { ...FIRST, stageSlug: 'rastreadores', version, entries: entries([1, false], [2, false]) },
      'ADMIN'
    );
    expect(second.status).toBe(409);
    expect(second.body).toEqual({
      code: 'CONFLICT',
      message: expect.any(String),
      current: first.body,
    });
    expect(db.marks.map((m) => m.present)).toEqual([true, true]);
  });

  test('la versión se controla en el UPDATE', async () => {
    await save(FIRST);
    await save({ ...FIRST, version: 1 });
    expect(prisma.listaAsistencia.updateMany.mock.calls[0][0].where).toEqual({
      stageSlug: 'rastreadores',
      date: new Date('2026-06-06'),
      version: 1,
    });
  });

  test('una versión de una lista que no existe es 409', async () => {
    const res = await save({ ...FIRST, version: 3 });
    expect(res.status).toBe(409);
    expect(res.body.current.taken).toBe(false);
  });

  test('si falta alguien es 409 y no se guarda nada', async () => {
    await save(FIRST);
    const before = structuredClone(db);
    expect((await save({ ...FIRST, version: 1, entries: entries([1, false]) })).status).toBe(409);
    expect(db).toEqual(before);
  });

  test.each([
    { entries: entries([1, true], [1, false]) },
    { entries: [] },
    { entries: [{ id: publicIdOf(1) }] },
    { entries: [{ id: publicIdOf(1), present: 'si' }] },
    { version: -1 },
    { version: undefined },
  ])('datos inválidos %#', async (change) => {
    expect((await save({ ...FIRST, ...change })).status).toBe(400);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  test.each([1, '1', 'abc', null, undefined])('un identificador %s es 404 antes de validar y sin ir a la base', async (id) => {
    const res = await save({ date: 'ayer', entries: [{ id: publicIdOf(1), present: true }, { id, present: true }] });
    expect([res.status, res.body]).toEqual([404, { message: 'Persona no encontrada' }]);
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.integrante.findMany).not.toHaveBeenCalled();
  });

  test('guarda por número interno y en ese orden, sin importar cómo llegan', async () => {
    await save({ ...FIRST, entries: entries([2, false], [1, true]) });
    expect(prisma.asistencia.deleteMany.mock.calls[0][0].where.integranteId.in).toEqual([1, 2]);
    expect(prisma.asistencia.createMany.mock.calls[0][0].data.map((m) => m.integranteId)).toEqual([1, 2]);
  });

  test('si cambió de etapa ese sábado, la nueva ve su marca y queda un solo registro', async () => {
    await save(FIRST);
    db.people[0].stageSlug = 'baqueanos';

    const list = (await call('GET', '', 'OTHER')).body;
    expect(list.taken).toBe(false);
    expect(list.items.map((p) => [p.id, p.present])).toEqual([
      [publicIdOf(1), true],
      [publicIdOf(3), null],
    ]);

    // La etapa anterior corrige su lista: no borra a quien ya no la integra.
    expect((await save({ ...FIRST, version: 1, entries: entries([2, true]) })).status).toBe(200);
    expect(db.marks.find((m) => m.integranteId === 1).present).toBe(true);

    expect((await save({ ...FIRST, entries: entries([1, true], [3, true]) }, 'OTHER')).status).toBe(200);
    expect(db.marks.filter((m) => m.integranteId === 1)).toHaveLength(1);
  });

  test('al corregir, null deja sin registro a quien llegó después y no baja su porcentaje', async () => {
    db.people[2].createdAt = new Date('2026-01-10T12:00:00Z');
    await save({ ...FIRST, entries: entries([3, true]), date: '2026-05-30' }, 'OTHER');
    await save(FIRST);
    db.people[2].stageSlug = 'rastreadores';

    const res = await save({
      ...FIRST,
      version: 1,
      entries: entries([1, false], [2, false], [3, null]),
    });
    expect(res.status).toBe(200);
    expect(res.body.items.map((p) => p.present)).toEqual([false, false, null]);
    expect(db.marks.filter((m) => m.integranteId === 3)).toHaveLength(1);

    const { body } = await call('GET', '/history?month=2026-06', 'COORDINATOR');
    expect(body.items[2]).toMatchObject({
      marks: {},
      month: { present: 0, total: 0 },
      year: { present: 1, total: 1 },
    });
  });

  test('null es 400 en una lista nueva o si ya hay registro, y no cambia nada', async () => {
    const body = { ...FIRST, entries: entries([1, true], [2, null]) };
    const fresh = await save(body);
    expect(prisma.$transaction).not.toHaveBeenCalled();
    await save(FIRST);
    const before = structuredClone(db);
    const marked = await save({ ...body, version: 1 });
    for (const res of [fresh, marked]) {
      expect(res.status).toBe(400);
      expect(res.body.errors).toEqual([{ field: 'entries', message: expect.any(String) }]);
    }
    expect(db).toEqual(before);
  });

  test('audita solo ids, también si la base falla', async () => {
    await save(FIRST);
    prisma.asistencia.createMany.mockRejectedValueOnce(new Error('sin conexión'));
    expect((await save({ ...FIRST, version: 1 })).status).toBe(500);
    expect(db.lists[0].version).toBe(1);
    expect(db.marks).toHaveLength(2);

    const audits = logs.filter((l) => l.includes('attendance.save'));
    expect(audits).toHaveLength(1);
    expect(audits[0]).toContain(
      '"listId":1,"stageSlug":"rastreadores","date":"2026-06-06","count":2'
    );
    expect(logs.join('\n')).not.toMatch(/Lucía|Pérez/);
  });
});

describe('historial', () => {
  const history = (month) => call('GET', `/history?month=${month}`, 'COORDINATOR');

  test('quien se anotó a mitad de año no arrastra ausencias', async () => {
    db.people[1].createdAt = new Date('2026-06-04T12:00:00Z');
    await save({ ...FIRST, date: '2026-05-23', entries: entries([1, true]) });
    await save({ ...FIRST, date: '2026-05-30', entries: entries([1, false]) });
    await save({ ...FIRST, entries: entries([1, true], [2, true]) });

    const june = (await history('2026-06')).body;
    expect(june).toEqual({
      stageSlug: 'rastreadores',
      month: '2026-06',
      saturdays: ['2026-06-06'],
      taken: ['2026-06-06'],
      items: [
        {
          id: publicIdOf(1),
          firstName: 'Lucía',
          lastName: 'Pérez',
          marks: { '2026-06-06': true },
          month: { present: 1, total: 1 },
          year: { present: 2, total: 3 },
        },
        {
          id: publicIdOf(2),
          firstName: 'Lucía',
          lastName: 'Pérez',
          marks: { '2026-06-06': true },
          month: { present: 1, total: 1 },
          year: { present: 1, total: 1 },
        },
      ],
    });

    const may = (await history('2026-05')).body;
    expect(may.saturdays).toEqual(['2026-05-02', '2026-05-09', '2026-05-16', '2026-05-23', '2026-05-30']);
    expect(may.taken).toEqual(['2026-05-23', '2026-05-30']);
    expect(may.items[0]).toMatchObject({
      marks: { '2026-05-23': true, '2026-05-30': false },
      month: { present: 1, total: 2 },
    });
    expect(may.items[1]).toMatchObject({ marks: {}, month: { present: 0, total: 0 } });
  });

  test('sábados: mes que empieza en sábado o domingo, y mes futuro', async () => {
    expect((await history('2025-02')).body.saturdays).toEqual([
      '2025-02-01', '2025-02-08', '2025-02-15', '2025-02-22',
    ]);
    expect((await history('2026-02')).body.saturdays[0]).toBe('2026-02-07');
    expect((await history('2026-07')).body.saturdays).toEqual([]);
  });

  test.each(['', '2026-13', '2026-6', '2026-06-06'])('mes inválido "%s"', async (month) => {
    expect((await history(month)).status).toBe(400);
  });
});
