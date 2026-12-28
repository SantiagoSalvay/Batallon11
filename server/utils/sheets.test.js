const crypto = require('crypto');
const express = require('express');
const cookieParser = require('cookie-parser');

process.env.JWT_SECRET = 'x'.repeat(40);
process.env.TOTP_ENCRYPTION_KEY = 'k'.repeat(40);

const { encrypt } = require('./cryptoAtRest');
const { signAccessToken } = require('./tokens');
const { publicIdOf, numericIds } = require('../testing/publicIds');
const { createFakeGoogle } = require('./sheets/fakeGoogle');

const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});

let db;
const matches = (row, where = {}) =>
  Object.entries(where).every(([k, v]) => {
    if (k === 'OR') return v.some((w) => matches(row, w));
    if (k === 'asistencias' || k === 'lista') return true;
    if (v === null || typeof v !== 'object') return row[k] === v;
    if (v instanceof Date) return row[k]?.getTime() === v.getTime();
    if ('not' in v && row[k] === v.not) return false;
    if ('in' in v && !v.in.some((x) => (x instanceof Date ? +x === +row[k] : x === row[k]))) return false;
    if ('lt' in v && !(row[k] !== null && row[k] < v.lt)) return false;
    if ('gte' in v && !(row[k] >= v.gte)) return false;
    if ('lte' in v && !(row[k] <= v.lte)) return false;
    return true;
  });
const update = (row, data) => {
  for (const [k, v] of Object.entries(data)) row[k] = v?.increment ? row[k] + v.increment : v;
};
const table = (name, defaults) => ({
  findMany: async ({ where } = {}) => structuredClone(db[name].filter((r) => matches(r, where))),
  findUnique: async ({ where }) => structuredClone(db[name].find((r) => matches(r, where)) ?? null),
  createMany: async ({ data }) => {
    for (const row of data) {
      const id = 'key' in row ? 'key' : 'id';
      if (!db[name].some((r) => r[id] === row[id])) db[name].push({ ...defaults, ...row });
    }
  },
  updateMany: async ({ where, data }) => {
    const rows = db[name].filter((r) => matches(r, where));
    rows.forEach((r) => update(r, data));
    return { count: rows.length };
  },
});
const marksWhere = (p, where) =>
  db.marks
    .filter((m) => m.integranteId === p.id && matches(m, where))
    .map((m) => ({ ...m, lista: { stageSlug: m.stageSlug } }));

const prisma = {
  jtiAccesoRevocado: { findUnique: async () => null },
  usuario: {
    findUnique: async ({ where: { publicId } }) => {
      const id = [1, 2, 3, 4].find((n) => publicIdOf(n) === publicId);
      return {
        id,
        publicId,
        role: { 1: 'ADMIN', 2: 'EDITOR', 3: 'COORDINATOR', 4: 'MEMBER' }[id],
        stageSlug: id === 3 ? 'rastreadores' : null,
        tokenVersion: 0,
      };
    },
  },
  hojaPlanilla: table('sheets', { sheetId: null, dirtyVersion: 1, syncedVersion: 0 }),
  estadoPlanilla: table('state', { lockToken: null, lockUntil: null, lastSyncAt: null, lastErrorAt: null }),
  integrante: {
    findMany: vi.fn(async ({ where, select }) =>
      structuredClone(
        db.people
          .filter((p) => matches(p, where))
          .map((p) => ({ ...p, asistencias: marksWhere(p, select.asistencias?.where) }))
      )
    ),
  },
  asistencia: {
    count: async () => 0,
    findMany: async ({ where }) =>
      db.marks.filter((m) => matches(m, where)).map((m) => ({ ...m, lista: { stageSlug: m.stageSlug } })),
    deleteMany: async ({ where }) => {
      db.marks = db.marks.filter((m) => !matches(m, where));
    },
    createMany: async ({ data }) => {
      db.marks.push(...data.map((m) => ({ ...m, stageSlug: 'rastreadores' })));
    },
    groupBy: async ({ where: { integrante, date } }) =>
      db.people
        .filter((p) => matches(p, integrante))
        .flatMap((p) =>
          [true, false].map((present) => ({
            integranteId: p.id,
            present,
            _count: { _all: marksWhere(p, { date, present }).length },
          }))
        ),
  },
  listaAsistencia: {
    create: async ({ data }) => void db.lists.push({ id: 1, version: 1, ...data }),
    findUnique: async () => db.lists[0] ?? null,
    findMany: async () => db.lists,
  },
  // La única sentencia directa es la que marca hojas: suma una versión o la crea.
  $executeRaw: async (_sql, keys) => {
    for (const key of keys) {
      const row = db.sheets.find((s) => s.key === key);
      if (row) row.dirtyVersion += 1;
      else db.sheets.push({ key, sheetId: null, dirtyVersion: 1, syncedVersion: 0 });
    }
  },
  $transaction: async (work) => work(prisma),
};
globalThis.__batallonPrisma = prisma;

const {
  attendanceKeys,
  stageKeys,
  markSheets,
  flushSheets,
  sheetStatus,
  rebuildSheets,
} = require('./sheets');

const health = (allergies) => {
  const no = { answer: 'NO', detail: '' };
  const record = { allergies, conditions: no, medication: no, diet: no, notes: '' };
  return { dataEncrypted: encrypt(JSON.stringify(record)) };
};
const person = (id, extra) => ({
  id,
  publicId: publicIdOf(id),
  titularId: null,
  relationship: 'MADRE',
  firstName: `Nombre${id}`,
  lastName: `Apellido${id}`,
  dniEncrypted: encrypt(`5011122${id}`),
  birthDate: new Date('2011-01-10'),
  stageSlug: 'rastreadores',
  emergencyName: 'Contacto Inventado',
  emergencyPhone: '3515550199',
  photoConsentAt: null,
  photoConsentRevokedAt: null,
  deactivatedAt: null,
  approvedAt: new Date('2026-03-01T12:00:00Z'),
  createdAt: new Date('2026-03-01T12:00:00Z'),
  fichaSalud: null,
  usuario: {
    datosRegistrado: { firstName: 'Adulta', lastName: 'Inventada', phone: '03515550101' },
  },
  ...extra,
});
const mark = (integranteId, day, present, stageSlug = 'rastreadores') => ({
  integranteId,
  date: new Date(day),
  present,
  stageSlug,
});

let google;
let logs;
const edit = async (keys, change = () => {}) => {
  change();
  await markSheets(prisma, keys);
  await flushSheets();
};
const names = (title) => google.table(title).slice(1).map((r) => r[0]);
const pending = async () => (await sheetStatus()).pending;
const connect = (key = privateKey) => {
  process.env.GOOGLE_SHEET_ID = 'planilla-falsa';
  process.env.GOOGLE_SHEETS_EMAIL = `${crypto.randomUUID()}@ejemplo.test`; // evita el token guardado
  process.env.GOOGLE_SHEETS_KEY = key;
};
const RASTREADORES = [...stageKeys('rastreadores'), ...attendanceKeys('rastreadores', 2026)];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime('2026-06-10T15:00:00Z');
  db = {
    people: [person(1), person(2), person(3, { stageSlug: 'baqueanos' }), person(4, { stageSlug: null })],
    marks: [],
    lists: [],
    sheets: [],
    state: [],
  };
  google = createFakeGoogle({ publicKey });
  vi.stubGlobal('fetch', google.fetch);
  connect();
  logs = [];
  for (const m of ['log', 'error']) {
    vi.spyOn(console, m).mockImplementation((...args) => logs.push(require('util').inspect(args)));
  }
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  for (const v of ['ID', 'S_EMAIL', 'S_KEY']) delete process.env[`GOOGLE_SHEET${v === 'ID' ? '_ID' : v}`];
});

describe('conexión', () => {
  test.each(['GOOGLE_SHEET_ID', 'GOOGLE_SHEETS_EMAIL', 'GOOGLE_SHEETS_KEY'])(
    'sin %s no hace nada',
    async (name) => {
      delete process.env[name];
      await edit(RASTREADORES);
      await rebuildSheets(1000);
      expect(google.calls).toEqual([]);
      expect(db.sheets).toEqual([]);
      expect(await sheetStatus()).toEqual({
        connected: false, url: null, lastSyncAt: null, pending: 0, lastErrorAt: null,
      });
    }
  );

  const body = privateKey.replace(/-----[^-]+-----|\n/g, '');
  test.each([
    ['con saltos reales', privateKey],
    ['con \\n escritos y comillas', `"${privateKey.replace(/\n/g, '\\n')}"`],
    ['con espacios en lugar de saltos', privateKey.replace(/\n/g, ' ')],
    ['solo el contenido', body],
  ])('acepta la clave %s', async (_name, key) => {
    connect(key);
    await flushSheets();
    expect(await pending()).toBe(0);
  });

  test('una clave rota no lanza ni se escribe en los logs', async () => {
    connect('clave-rota-secreta');
    await flushSheets();
    expect((await sheetStatus()).lastErrorAt).toBeTruthy();
    expect(logs.join('')).toContain('quedó pendiente');
    expect(logs.join('')).not.toContain('secreta');
  });
});

describe('hojas', () => {
  test('la primera vez crea todas en orden, con color, y no toca las del dueño', async () => {
    const own = structuredClone(google.sheet('Hoja 1'));
    await flushSheets();
    expect(google.titles()).toEqual([
      'Hoja 1',
      'Resumen',
      ...['Horneros', 'Caminantes', 'Pioneros', 'Rastreadores', 'Baqueanos', 'Soles'].flatMap((s) => [
        `${s} - Chicos`, `${s} - Inscripciones`, `${s} - Asistencia`,
      ]),
      'Sin etapa',
    ]);
    expect(google.sheet('Hoja 1')).toEqual(own);
    expect(await sheetStatus()).toEqual({
      connected: true,
      url: 'https://docs.google.com/spreadsheets/d/planilla-falsa/edit',
      lastSyncAt: new Date('2026-06-10T15:00:00Z'),
      pending: 0,
      lastErrorAt: null,
    });
    // Token, lista de hojas, crear y escribir: cuatro pedidos para veinte hojas.
    expect(google.calls).toEqual(['token', 'read', 'write', 'write']);
  });

  test('sin cambios pendientes no llama a Google', async () => {
    await flushSheets();
    google.calls.length = 0;
    await flushSheets();
    expect(google.calls).toEqual([]);
  });

  test('columnas, tipos y fecha de cálculo de "Chicos"', async () => {
    db.people[0].fichaSalud = health({ answer: 'YES', detail: 'Maní inventado' });
    db.people[1].fichaSalud = health({ answer: 'NO', detail: '' });
    await flushSheets();
    const sheet = google.sheet('Rastreadores - Chicos');
    expect(sheet.rows[0].values.map((c) => c.userEnteredValue)).toEqual([
      { stringValue: 'Datos y edades al' },
      { numberValue: 46183 }, // 10/06/2026
    ]);
    const [header, first, second] = google.table('Rastreadores - Chicos');
    expect(header).toEqual([
      'Apellido', 'Nombre', 'DNI', 'Fecha de nacimiento', 'Edad', 'Adulto responsable', 'Vínculo',
      'Celular', 'Contacto de emergencia', 'Celular de emergencia', 'Salud',
    ]);
    expect(first).toEqual([
      'Apellido1', 'Nombre1', '50111221', 40553, 15, 'Inventada, Adulta', 'Madre',
      '03515550101', 'Contacto Inventado', '3515550199', 'Ver ficha en el sitio',
    ]);
    expect(second.at(-1)).toBe(null);
    const typeOf = (column) =>
      sheet.formats.find((f) => f.range.startColumnIndex === column && f.range.startRowIndex === 2)
        .numberFormat.type;
    expect([2, 3, 7].map(typeOf)).toEqual(['TEXT', 'DATE', 'TEXT']);
    expect(sheet.protections).toMatchObject([{ warningOnly: true }]);
    expect(sheet.filter.startRowIndex).toBe(1);
  });

  test('no viajan dirección, salud ni datos de más, y no los pide a la base', async () => {
    Object.assign(db.people[0], {
      fichaSalud: health({ answer: 'YES', detail: 'Maní inventado' }),
      address: 'Calle Secreta 1',
    });
    db.people[0].usuario.datosRegistrado.address = 'Calle Secreta 1';
    await flushSheets();
    expect(google.bodies.join('')).not.toMatch(/Secreta|Maní|allergies|dniEncrypted/);
    const { select } = prisma.integrante.findMany.mock.calls.at(-1)[0];
    expect(Object.keys(select.usuario.select.datosRegistrado.select)).toEqual([
      'firstName', 'lastName', 'phone',
    ]);
  });

  test('lo que parece una fórmula queda como texto', async () => {
    db.people[0].firstName = '=IMPORTXML("http://x")';
    db.people[0].emergencyName = '+1';
    await flushSheets();
    const [row] = google.sheet('Rastreadores - Chicos').rows.slice(2);
    expect(row.values[1].userEnteredValue).toEqual({ stringValue: '=IMPORTXML("http://x")' });
    expect(row.values[8].userEnteredValue).toEqual({ stringValue: '+1' });
    expect(google.bodies.join('')).not.toContain('formulaValue');
  });

  test('inscripciones: baja, fotos y otra etapa; sin aprobar no figura', async () => {
    Object.assign(db.people[0], { deactivatedAt: new Date(), photoConsentAt: new Date() });
    Object.assign(db.people[1], {
      birthDate: new Date('2000-01-01'),
      createdAt: new Date('2026-03-02T02:00:00Z'), // todavía 1/3 en Córdoba
    });
    db.people.push(person(5, { approvedAt: null }));
    await flushSheets();
    expect(google.table('Rastreadores - Inscripciones').slice(1)).toEqual([
      ['Apellido1', 'Nombre1', 46082, 'Inventada, Adulta', 'Baja', 'Autorizada', null],
      ['Apellido2', 'Nombre2', 46082, 'Inventada, Adulta', 'Activo', 'No autorizada', 'Baqueanos'],
    ]);
    expect(names('Rastreadores - Chicos')).toEqual(['Apellido2']);
    expect(names('Sin etapa')).toEqual(['Apellido4']);
    expect(google.table('Resumen')[4]).toEqual(['Rastreadores', 1, 2, null]);
  });

  test('repetir no duplica; bajas, cambios de etapa y borrados se reflejan', async () => {
    await flushSheets();
    await edit(RASTREADORES);
    await edit(RASTREADORES);
    expect(names('Rastreadores - Chicos')).toEqual(['Apellido1', 'Apellido2']);
    expect(google.sheet('Rastreadores - Chicos').protections).toHaveLength(1);

    await edit([...RASTREADORES, ...stageKeys('baqueanos')], () => {
      db.people[0].stageSlug = 'baqueanos';
    });
    expect(names('Rastreadores - Asistencia')).toEqual(['Apellido2']);
    expect(names('Baqueanos - Chicos')).toEqual(['Apellido1', 'Apellido3']);

    await edit(RASTREADORES, () => {
      db.people.splice(1, 1);
    });
    expect(names('Rastreadores - Inscripciones')).toEqual([]);
    expect(JSON.stringify([...google.book.values()])).not.toContain('Apellido2');
  });

  test('no pisa una hoja ajena con el mismo nombre', async () => {
    google = createFakeGoogle({ publicKey, sheets: [{ sheetId: 7, title: 'resumen' }] });
    vi.stubGlobal('fetch', google.fetch);
    await flushSheets();
    await edit(RASTREADORES);
    expect(google.sheet('resumen')).toMatchObject({ sheetId: 7, rows: [], protections: [] });
    expect(google.sheet('Resumen (sitio)').rows.length).toBeGreaterThan(5);
  });

  test('si el dueño borra o renombra una hoja del sitio, vuelve completa y en su lugar', async () => {
    await flushSheets();
    const before = google.titles();
    google.book.delete(google.sheet('Baqueanos - Chicos').sheetId);
    google.sheet('Soles - Chicos').title = 'Otra cosa';
    await edit(RASTREADORES);
    expect(google.titles()).toEqual(before);
    expect(names('Baqueanos - Chicos')).toEqual(['Apellido3']);
  });
});

test('no lleva ningún identificador, ni el interno ni el público', async () => {
  const ids = { id: 987001, userId: 987002, titularId: 987002, publicId: publicIdOf(987001) };
  db.people = [person(1, ids), person(1, { ...ids, id: 987003, stageSlug: null })];
  db.marks = [mark(987001, '2026-06-06', true)];
  await flushSheets();
  const written = JSON.stringify(google.titles().map((title) => google.table(title)));
  expect(written).toContain('Apellido1');
  expect(written).not.toMatch(/98700/);
});

describe('asistencia', () => {
  test('al cambiar el año, la anterior queda con el año en el nombre', async () => {
    db.marks = [mark(1, '2026-06-06', true), mark(2, '2026-06-06', false)];
    await flushSheets();
    const old = google.sheet('Rastreadores - Asistencia').sheetId;
    db.people[0].stageSlug = 'baqueanos';
    vi.setSystemTime('2027-01-01T03:00:00Z');
    await flushSheets();
    expect(google.sheet('Rastreadores - Asistencia 2026').sheetId).toBe(old);
    expect(google.sheet('Rastreadores - Asistencia').sheetId).not.toBe(old);
    expect(names('Rastreadores - Asistencia 2026')).toEqual(['Apellido1', 'Apellido2']);

    // Rehacer todo conserva a quien después cambió de etapa, y saca a quien se borró.
    db.people.splice(1, 1);
    db.marks.pop();
    await rebuildSheets(4000);
    expect(names('Rastreadores - Asistencia 2026')).toEqual(['Apellido1']);
  });

  describe('por la API', () => {
    let server;
    let base;
    const call = async (method, path, id, body) => {
      const started = performance.now();
      const res = await realFetch(`${base}${path}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(id && { Cookie: `b11_access=${signAccessToken({ publicId: publicIdOf(id), tokenVersion: 0 }, `j${id}`)}` }),
        },
        body: body && JSON.stringify(body),
      });
      const json = await res.json();
      expect(numericIds(json)).toEqual([]);
      return { status: res.status, body: json, ms: performance.now() - started };
    };
    const realFetch = fetch;
    beforeAll(async () => {
      const app = express();
      app.use(cookieParser(), express.json());
      app.use('/attendance', require('../routes/attendance'));
      app.use('/sheet', require('../routes/sheet'));
      app.use(require('../middleware/errorHandler'));
      await new Promise((r) => (server = app.listen(0, '127.0.0.1', r)));
      base = `http://127.0.0.1:${server.address().port}`;
    });
    afterAll(() => server.close());

    const LIST = {
      date: '2026-06-06',
      version: 0,
      entries: [
        { id: publicIdOf(1), present: true },
        { id: publicIdOf(2), present: false },
      ],
    };

    test('guardar llega a la planilla, con el mismo porcentaje que el historial', async () => {
      db.marks = [
        mark(1, '2026-05-30', false),
        mark(1, '2026-05-23', true, 'baqueanos'),
        mark(1, '2025-12-27', false),
      ];
      expect((await call('PUT', '/attendance', 3, LIST)).status).toBe(200);
      const { body } = await call('GET', '/attendance/history?month=2026-06', 3);
      const [header, first, second] = google.table('Rastreadores - Asistencia');
      const { present, total } = body.items[0].year;
      expect([present, total]).toEqual([2, 3]);
      expect(first.slice(2, 4)).toEqual([present, present / total]);
      expect(header.slice(0, 5)).toEqual(['Apellido', 'Nombre', 'Presentes', 'Porcentaje', 46025]); // 3/1
      expect(header).toHaveLength(4 + 52);
      expect(header.map((h, i) => first[i] && i > 3 && first[i]).filter(Boolean)).toEqual(['P', 'A', 'P']);
      expect(second.slice(2, 4)).toEqual([0, 0]);
      expect(google.table('Resumen')[4]).toEqual(['Rastreadores', 2, 2, 0.5]);
      expect(names('Rastreadores - Asistencia 2025')).toEqual(['Apellido1']);
    });

    test('si Google falla, la asistencia se guarda y sale con el próximo cambio', async () => {
      google.before = () => {
        throw Object.assign(new Error('Lucía Pérez'), { status: 503 });
      };
      expect((await call('PUT', '/attendance', 3, LIST)).status).toBe(200);
      expect(db.marks).toHaveLength(2);
      expect(await sheetStatus()).toMatchObject({ lastSyncAt: null, lastErrorAt: new Date() });
      expect(await pending()).toBe(20);
      expect(logs.join('')).not.toContain('Lucía');

      google.before = null;
      await edit(['baqueanos:chicos']);
      expect(await sheetStatus()).toMatchObject({ pending: 0, lastErrorAt: null });
      expect(google.table('Rastreadores - Asistencia')[1][2]).toBe(1);
    });

    test('si Google no contesta, responde igual en menos de 4 s', async () => {
      vi.useRealTimers();
      google.before = (_kind, { signal }) =>
        new Promise((_, no) => signal.addEventListener('abort', () => no(signal.reason)));
      const res = await call('PUT', '/attendance', 3, LIST);
      expect(res.status).toBe(200);
      expect(res.ms).toBeLessThan(4300);
      expect(await pending()).toBe(20);
      expect(db.state[0]).toMatchObject({ lockToken: null, lastErrorAt: expect.any(Date) });
    }, 8000);

    test('/api/sheet es solo para ADMIN, y tiene límite', async () => {
      for (const [method, path] of [['GET', '/sheet'], ['POST', '/sheet/sync']]) {
        expect((await call(method, path)).status).toBe(401);
        for (const id of [2, 3, 4]) expect((await call(method, path, id)).status).toBe(403);
      }
      expect(google.calls).toEqual([]);
      expect((await call('GET', '/sheet', 1)).body).toMatchObject({ connected: true, pending: 20 });
      const res = await call('POST', '/sheet/sync', 1);
      expect(res.body).toMatchObject({ connected: true, pending: 0, lastErrorAt: null });
      expect(logs.join('')).toContain('"action":"sheet.sync"');
      const statuses = [];
      for (let i = 0; i < 10; i += 1) statuses.push((await call('POST', '/sheet/sync', 1)).status);
      expect(statuses.at(-2)).toBe(200);
      expect(statuses.at(-1)).toBe(429);
    });
  });
});

describe('dos cambios a la vez', () => {
  test('lo que cambia mientras escribe sale en otra vuelta', async () => {
    await flushSheets();
    let changed = false;
    google.after = async (kind) => {
      if (kind !== 'write' || changed) return;
      changed = true;
      db.people[0].firstName = 'Nuevo';
      await markSheets(prisma, RASTREADORES);
    };
    await edit(RASTREADORES);
    expect(changed).toBe(true);
    expect(google.table('Rastreadores - Chicos')[1][1]).toBe('Nuevo');
    expect(await pending()).toBe(0);
  });

  test('varios a la vez: escribe uno por turno y no queda nada viejo', async () => {
    await flushSheets();
    let open = 0;
    let most = 0;
    google.before = async () => {
      open += 1;
      most = Math.max(most, open);
      await new Promise((r) => setTimeout(r, 20));
      open -= 1;
    };
    await Promise.all(
      ['Uno', 'Dos', 'Tres'].map((firstName, i) =>
        edit(RASTREADORES, () => {
          db.people[i % 2].firstName = firstName;
        })
      )
    );
    expect(most).toBe(1);
    expect(google.table('Rastreadores - Chicos').slice(1).map((r) => r[1])).toEqual(['Tres', 'Dos']);
    expect(await pending()).toBe(0);
  });

  test('un pedido cortado que llega tarde no pisa lo nuevo', async () => {
    await flushSheets();
    let late;
    google.before = (kind, { body }) => {
      if (kind !== 'write') return;
      late = JSON.parse(body);
      throw new TypeError('se cortó');
    };
    await edit(RASTREADORES);
    expect(await pending()).toBe(4);

    google.before = null;
    await edit(RASTREADORES, () => {
      db.people[0].firstName = 'Nuevo';
    });
    expect(() => google.batch(late)).toThrow('400');
    expect(google.table('Rastreadores - Chicos')[1][1]).toBe('Nuevo');
  });

  test('si se aplicó pero no llegó la respuesta, repetir deja lo mismo', async () => {
    google.after = (kind) => {
      if (kind === 'write') throw new TypeError('se cortó');
    };
    await flushSheets();
    google.after = null;
    await flushSheets();
    expect(new Set(google.titles()).size).toBe(21);
    expect(names('Rastreadores - Chicos')).toEqual(['Apellido1', 'Apellido2']);
    expect(await pending()).toBe(0);
  });

  test('un turno vencido no traba a los demás', async () => {
    db.state = [{ id: 1, lockToken: 'muerto', lockUntil: new Date(Date.now() - 1) }];
    await flushSheets();
    expect(await pending()).toBe(0);
  });

  test('una hoja que Google rechaza no frena a las otras', async () => {
    await flushSheets();
    const bad = google.sheet('Rastreadores - Chicos').sheetId;
    google.before = (kind, { body }) => {
      if (kind === 'write' && body.includes(`"range":{"sheetId":${bad}},"rows"`)) {
        throw Object.assign(new Error(), { status: 400 });
      }
    };
    await edit(RASTREADORES);
    expect(db.sheets.filter((s) => s.dirtyVersion > s.syncedVersion).map((s) => s.key)).toEqual([
      'rastreadores:chicos',
    ]);
  });
});

test('claves', () => {
  expect(attendanceKeys('soles', 2025)).toEqual(['soles:asistencia:2025', 'resumen']);
  expect(stageKeys(null)).toEqual(['sin-etapa', 'resumen']);
  expect(stageKeys('soles')).toEqual(['soles:chicos', 'soles:inscripciones', 'resumen']);
});
