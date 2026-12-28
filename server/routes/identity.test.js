const fs = require('fs');
const express = require('express');
const cookieParser = require('cookie-parser');
const sharp = require('sharp');
const writer = require('zxing-wasm/writer');

process.env.JWT_SECRET = 'x'.repeat(40);
process.env.TOTP_ENCRYPTION_KEY = 'k'.repeat(40);

const { encrypt, decryptBytes } = require('../utils/cryptoAtRest');
const { signAccessToken } = require('../utils/tokens');
const { publicIdOf, numericIds } = require('../testing/publicIds');
const legal = require('../../shared/legal.json');
const sheets = require('../utils/sheets');

const ADMIN = 1;
const EDITOR = 2;
const COORDINATOR = 3;
const FAMILY = 10;
const OTHER = 11;
const MINOR = 12;
const DAY = 864e5;

// Datos inventados.
const TRAMITE = '00999888777';
const DNI_TEXT = `${TRAMITE}@MUÑOZ PEREZ@LUCIA BELEN@F@01234567@A@10/05/1990@01/02/2015@204`;
const ACCOUNT = { firstName: 'Lucía  Belén', lastName: 'Muñoz Pérez', dni: '1234567', birthDate: '1990-05-10' };

let users;
let identities;
let photos;
let people;
let logs;

const account = (id, role) => ({
  id,
  publicId: publicIdOf(id),
  role,
  tokenVersion: 0,
  stageSlug: null,
  name: `Usuario ${id}`,
});
const family = (id, over = {}) => {
  const { dni, birthDate, ...names } = { ...ACCOUNT, ...over };
  return {
    ...account(id, 'MEMBER'),
    datosRegistrado: { userId: id, ...names, dniEncrypted: encrypt(dni), birthDate: new Date(birthDate) },
  };
};
const identityOf = (id) => identities.find((v) => v.userId === id) ?? null;
const photoOf = (id) => photos.find((p) => p.userId === id) ?? null;
const userOf = (id) => users.find((u) => u.id === id);
const userBy = ({ id, publicId }) => users.find((u) => u.id === id || u.publicId === publicId);
const withPhoto = (row) => row && { ...row, foto: photoOf(row.userId), decididaPor: userOf(row.decidedById) };

function memberOf(id) {
  const user = userOf(id);
  if (!user?.datosRegistrado) return null;
  const integrantes = people.filter((p) => p.userId === id && !p.deactivatedAt);
  return { ...user, verificacion: withPhoto(identityOf(id)), integrantes };
}
const waiting = (v) =>
  v.status === 'EN_REVISION' && (v.method === 'EN_PERSONA' || Date.now() - v.submittedAt < 30 * DAY);

const db = {
  jtiAccesoRevocado: { findUnique: async () => null },
  usuario: {
    findUnique: vi.fn(async ({ where }) => userBy(where) ?? null),
    findFirst: vi.fn(async ({ where }) => memberOf(userBy(where)?.id)),
  },
  datosRegistrado: { findUnique: async ({ where }) => userOf(where.userId)?.datosRegistrado ?? null },
  verificacionIdentidad: {
    findUnique: async ({ where }) => identityOf(where.userId),
    count: async () => identities.filter(waiting).length,
    findMany: async () =>
      identities
        .filter((v) => waiting(v) || v.changedAt)
        .map((v) => ({
          ...v,
          usuario: {
            publicId: publicIdOf(v.userId),
            datosRegistrado: userOf(v.userId).datosRegistrado,
            _count: { integrantes: memberOf(v.userId).integrantes.filter((p) => !p.titularId).length },
          },
        })),
    create: async ({ data }) => {
      identities.push({ status: 'FALTA', changedAt: null, ...data });
    },
    update: async ({ where, data }) => {
      const old = identityOf(where.userId);
      const next = { ...old, ...data, version: old.version + data.version.increment };
      identities = identities.map((v) => (v === old ? next : v));
      return next;
    },
    upsert: async ({ where, create, update }) => {
      if (identityOf(where.userId)) return db.verificacionIdentidad.update({ where, data: update });
      await db.verificacionIdentidad.create({ data: create });
      return identityOf(where.userId);
    },
    updateMany: async ({ where, data }) => {
      for (const v of identities) {
        if (v.status === where.status && v.method === where.method && v.submittedAt <= where.submittedAt.lte) {
          await db.verificacionIdentidad.update({ where: v, data });
        }
      }
    },
  },
  fotoDni: {
    findFirst: vi.fn(async ({ where }) => {
      const userId = userBy(where.verificacion.usuario)?.id;
      const photo = photoOf(userId);
      const visible =
        photo?.createdAt > where.createdAt.gt &&
        identityOf(userId).status === where.verificacion.status;
      return visible ? photo : null;
    }),
    create: async ({ data }) => photos.push(data),
    deleteMany: async ({ where }) => {
      const before = photos.length;
      photos = photos.filter((p) =>
        where.userId ? p.userId !== where.userId : p.createdAt > where.createdAt.lte
      );
      return { count: before - photos.length };
    },
  },
  integrante: {
    findMany: async ({ where }) => people.filter((p) => p.userId === where.userId && !p.approvedAt),
    updateMany: async ({ where, data }) => {
      people = people.map((p) => (p.userId === where.userId && !p.approvedAt ? { ...p, ...data } : p));
    },
  },
  listaAsistencia: { findMany: async () => [] },
};
// Como FOR UPDATE: quien pide el bloqueo espera a que termine la transacción que lo tiene.
let locked = Promise.resolve();
db.$transaction = async (fn) => {
  let release = () => {};
  const $queryRaw = ([query]) => {
    if (!query.includes('"usuarios"')) return [];
    const previous = locked;
    locked = new Promise((r) => (release = r));
    return previous;
  };
  const before = [identities, photos, people];
  try {
    return await fn({ ...db, $queryRaw });
  } catch (err) {
    [identities, photos, people] = before;
    throw err;
  } finally {
    release();
  }
};
globalThis.__batallonPrisma = db;

const { resetIdentity, purgeExpiredPhotos, identityView, canAddMembers } = require('../utils/identity');
const { parseDniCode, compareDni } = require('../utils/dniCode');

let server;
let base;
let dniPhoto;
let otherPhoto;
let blankPhoto;

/** Una tarjeta de muestra con el código dibujado como en el frente del DNI. */
async function samplePhoto(text) {
  const composite = [
    {
      input: Buffer.from('<svg width="900" height="200"><text x="20" y="150" font-size="150">MUESTRA</text></svg>'),
      left: 900,
      top: 150,
    },
  ];
  if (text) {
    const { image } = await writer.writeBarcode(text, { format: 'PDF417', scale: 4 });
    const input = await sharp(Buffer.from(await image.arrayBuffer())).resize({ width: 1400 }).png().toBuffer();
    composite.push({ input, left: 700, top: 800 });
  }
  return sharp({ create: { width: 2400, height: 1500, channels: 3, background: '#dfe8ee' } })
    .composite(composite)
    .withExif({ IFD0: { Copyright: 'dato-oculto' } })
    .jpeg()
    .toBuffer();
}

const cookie = (id) => ({ Cookie: `b11_access=${signAccessToken({ publicId: publicIdOf(id), tokenVersion: 0 }, `j${id}`)}` });

async function call(method, path, userId, body) {
  const res = await fetch(`${base}/api/${path}`, {
    method,
    headers: { ...(body && { 'Content-Type': 'application/json' }), ...(userId && cookie(userId)) },
    body: body && JSON.stringify(body),
  });
  const json = await res.json();
  expect(numericIds(json)).toEqual([]);
  return { status: res.status, body: json };
}

async function upload(userId, photo, fields = { consent: 'true' }) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.append(key, value);
  if (photo) form.append('photo', new Blob([photo], { type: 'image/jpeg' }), 'dni.jpg');
  const res = await fetch(`${base}/api/identity/photo`, { method: 'POST', headers: cookie(userId), body: form });
  return { status: res.status, body: await res.json() };
}

/** Deja una foto en revisión sin pasar por la lectura. */
function waitingPhoto(userId = FAMILY, over = {}) {
  const submittedAt = over.submittedAt ?? new Date();
  identities.push({
    userId,
    status: 'EN_REVISION',
    method: 'FOTO',
    autoResult: 'COINCIDE',
    autoDiffs: [],
    submittedAt,
    changedAt: null,
    version: 1,
    ...over,
  });
  photos.push({ userId, dataEncrypted: Buffer.from('cifrada'), createdAt: submittedAt });
}
const child = (id, over = {}) => ({
  id,
  publicId: publicIdOf(id),
  userId: FAMILY,
  titularId: null,
  firstName: 'Bruno',
  lastName: 'Muñoz',
  birthDate: new Date('2017-03-04'),
  stageSlug: 'baqueanos',
  approvedAt: null,
  deactivatedAt: null,
  ...over,
});

beforeAll(async () => {
  writer.prepareZXingModule({
    overrides: { wasmBinary: fs.readFileSync(require.resolve('zxing-wasm/writer/zxing_writer.wasm')) },
  });
  [dniPhoto, otherPhoto, blankPhoto] = await Promise.all([
    samplePhoto(DNI_TEXT),
    samplePhoto(DNI_TEXT.replace('LUCIA BELEN', 'OTRA').replace('01234567', '30111222')),
    samplePhoto(null),
  ]);
  const app = express();
  app.use(cookieParser(), express.json());
  app.use('/api/identity', require('./identity'));
  app.use('/api/verifications', require('./verifications'));
  app.get('/media/*key', require('../utils/storage').serveMedia);
  app.use(require('../middleware/errorHandler'));
  await new Promise((resolve) => (server = app.listen(0, '127.0.0.1', resolve)));
  base = `http://127.0.0.1:${server.address().port}`;
});
afterAll(() => server.close());

beforeEach(() => {
  users = [
    account(ADMIN, 'ADMIN'),
    account(EDITOR, 'EDITOR'),
    { ...account(COORDINATOR, 'COORDINATOR'), stageSlug: 'baqueanos' },
    family(FAMILY),
    family(OTHER),
    family(MINOR, { birthDate: new Date(Date.now() - 17 * 365 * DAY).toISOString().slice(0, 10) }),
  ];
  identities = [];
  photos = [];
  people = [child(1), child(2, { deactivatedAt: new Date() }), child(3, { userId: OTHER })];
  logs = [];
  vi.stubEnv('LEGAL_DATOS_DE_PRUEBA', '1');
  for (const level of ['log', 'info', 'warn', 'error']) {
    vi.spyOn(console, level).mockImplementation((...args) => logs.push(args.map(String).join(' ')));
  }
  vi.spyOn(sheets, 'markSheets').mockResolvedValue();
  vi.spyOn(sheets, 'flushSheets').mockResolvedValue();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe('lectura del código', () => {
  const read = parseDniCode(DNI_TEXT);
  const compare = (over) => compareDni(read, { ...ACCOUNT, ...over });

  it('no distingue tildes, ñ, mayúsculas, espacios ni ceros adelante', () => {
    expect(compare({})).toEqual({ autoResult: 'COINCIDE', autoDiffs: [] });
    expect(compare({ firstName: 'LUCIA BELÉN', lastName: 'munoz-perez' }).autoResult).toBe('COINCIDE');
  });

  it('nombra lo que difiere, sin valores', () => {
    expect(compare({ firstName: 'Ana', lastName: 'Gómez', dni: '30111222', birthDate: '1991-05-10' })).toEqual({
      autoResult: 'NO_COINCIDE',
      autoDiffs: ['firstName', 'lastName', 'dni', 'birthDate'],
    });
  });

  it('avisa si el DNI es de un menor', () => {
    const minor = parseDniCode(DNI_TEXT.replace('10/05/1990', '10/05/2015'));
    expect(compareDni(minor, { ...ACCOUNT, birthDate: '2015-05-10' }).autoDiffs).toEqual(['adult']);
  });

  it('acepta un nombre cortado en 35 letras, pero no uno corto que solo empieza igual', () => {
    const long = 'MARIA DE LOS ANGELES GUADALUPE BELEN';
    const cut = parseDniCode(DNI_TEXT.replace('LUCIA BELEN', long.slice(0, 35)));
    expect(compareDni(cut, { ...ACCOUNT, firstName: long }).autoResult).toBe('COINCIDE');
    expect(compare({ firstName: 'Lucía Belén Ana' }).autoDiffs).toEqual(['firstName']);
  });

  it('un código que no se entiende es ilegible', () => {
    for (const text of ['https://example.com/x', 'A@B@C', '', DNI_TEXT.replace('10/05/1990', '45/15/1990')]) {
      expect(parseDniCode(text)).toBeNull();
    }
    expect(compareDni(null, ACCOUNT)).toEqual({ autoResult: 'ILEGIBLE', autoDiffs: [] });
  });
});

describe('subir la foto', () => {
  it('coincide: guarda cifrado y sin metadatos, y no le cuenta el resultado a la familia', async () => {
    const invented = { consent: 'true', autoResult: 'NO_COINCIDE', status: 'VERIFICADA', textsVersion: 'x' };
    const res = await upload(FAMILY, dniPhoto, invented);
    expect(res.status).toBe(200);
    expect(Object.keys(res.body.identity).sort()).toEqual(
      ['decidedAt', 'expiresAt', 'method', 'reason', 'status', 'submittedAt'].sort()
    );
    const row = identityOf(FAMILY);
    expect(row).toMatchObject({
      status: 'EN_REVISION',
      method: 'FOTO',
      autoResult: 'COINCIDE',
      autoDiffs: [],
      textsVersion: legal.version,
      version: 1,
    });
    expect(row.consentAt).toBeInstanceOf(Date);

    const stored = photoOf(FAMILY).dataEncrypted;
    expect(stored.subarray(0, 3).toString('hex')).not.toBe('ffd8ff');
    const image = Buffer.from(decryptBytes(stored));
    expect((await sharp(image).metadata()).format).toBe('jpeg');
    expect(image.includes('dato-oculto')).toBe(false);
    expect(dniPhoto.includes('dato-oculto')).toBe(true);

    const seen = JSON.stringify([res.body, identities, logs]);
    for (const secret of [TRAMITE, '1234567', 'LUCIA', 'Lucía']) expect(seen).not.toContain(secret);
  });

  it('no coincide: guarda solo los nombres de los datos', async () => {
    expect((await upload(FAMILY, otherPhoto)).status).toBe(200);
    expect(identityOf(FAMILY)).toMatchObject({ autoResult: 'NO_COINCIDE', autoDiffs: ['firstName', 'dni'] });
  });

  it('ilegible también queda para revisar, y reemplazar borra la anterior', async () => {
    waitingPhoto();
    const old = photoOf(FAMILY);
    expect((await upload(FAMILY, blankPhoto)).status).toBe(200);
    expect(identityOf(FAMILY)).toMatchObject({ status: 'EN_REVISION', autoResult: 'ILEGIBLE', version: 2 });
    expect(photos).toHaveLength(1);
    expect(photos[0]).not.toBe(old);
  }, 15000);

  it('rechaza lo que no es una foto, lo roto, lo enorme y la falta de permiso', async () => {
    const huge = await sharp({ create: { width: 6000, height: 5000, channels: 3, background: '#fff' } })
      .jpeg()
      .toBuffer();
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>');
    const cases = [
      [null, 'photo'],
      [Buffer.from('%PDF-1.7 hola'), 'photo'],
      [svg, 'photo'],
      [dniPhoto.subarray(0, 300), 'photo'],
      [dniPhoto.subarray(0, dniPhoto.length / 2), 'photo'],
      [huge, 'photo'],
      [Buffer.alloc(5 * 1024 * 1024 + 1), 'photo'],
      [dniPhoto, 'consent', { consent: 'false' }],
      [dniPhoto, 'consent', {}],
    ];
    // Otra cuenta en la mitad: el tope por hora es de 10 por cuenta.
    for (const [photo, field, fields] of cases) {
      const res = await upload(OTHER, photo, fields);
      expect([res.status, res.body.errors?.[0].field]).toEqual([400, field]);
    }
    expect(identities).toEqual([]);
    expect(photos).toEqual([]);
    expect((await upload(OTHER, null)).status).toBe(400);
    expect((await upload(OTHER, null)).status).toBe(429);
  });

  it('registro cerrado, cuenta de un menor o ya verificada: no recibe nada', async () => {
    const both = async (userId) => [
      await upload(userId, dniPhoto),
      await call('POST', 'identity/in-person', userId, {}),
    ];
    for (const res of await both(MINOR)) expect(res.status).toBe(403);
    identities.push({ userId: FAMILY, status: 'VERIFICADA', version: 3 });
    for (const res of await both(FAMILY)) expect(res.status).toBe(409);
    const open = legal.registroAbierto;
    legal.registroAbierto = false;
    vi.stubEnv('LEGAL_DATOS_DE_PRUEBA', '');
    try {
      for (const res of await both(FAMILY)) {
        expect([res.status, res.body.code]).toEqual([403, 'REGISTRATION_CLOSED']);
      }
    } finally {
      legal.registroAbierto = open;
    }
    expect(photos).toEqual([]);
  });

  it('elegir en persona borra la foto', async () => {
    waitingPhoto();
    const res = await call('POST', 'identity/in-person', FAMILY, {});
    expect(res.body.identity).toMatchObject({ status: 'EN_REVISION', method: 'EN_PERSONA', expiresAt: null });
    expect(photos).toEqual([]);
    expect(identityOf(FAMILY)).toMatchObject({ autoResult: null, version: 2 });
  });
});

describe('revisar', () => {
  const post = (action, body, userId = FAMILY) => call('POST', `verifications/${publicIdOf(userId)}/${action}`, ADMIN, body);

  it('solo el ADMIN entra, y la familia no usa las rutas ajenas', async () => {
    waitingPhoto();
    for (const [userId, status] of [[null, 401], [EDITOR, 403], [COORDINATOR, 403], [FAMILY, 403]]) {
      for (const path of ['', '/count', `/${publicIdOf(FAMILY)}`, `/${publicIdOf(FAMILY)}/photo`]) {
        expect((await call('GET', `verifications${path}`, userId)).status).toBe(status);
      }
      for (const action of ['approve', 'in-person', 'retry']) {
        expect((await call('POST', `verifications/${publicIdOf(FAMILY)}/${action}`, userId, { version: 1 })).status).toBe(status);
      }
    }
    expect((await call('POST', 'identity/in-person', ADMIN, {})).status).toBe(403);
    expect(photos).toHaveLength(1);
  });

  it('un número viejo, un texto o una cuenta que no existe es 404', async () => {
    waitingPhoto();
    const { usuario, fotoDni } = db;
    const attempts = async (id) => {
      const body = { version: 1, confirmed: true, reason: 'BORROSA' };
      return [
        await call('GET', `verifications/${id}`, ADMIN),
        await call('GET', `verifications/${id}/photo`, ADMIN),
        ...(await Promise.all(
          ['approve', 'in-person', 'retry'].map((a) => call('POST', `verifications/${id}/${a}`, ADMIN, body))
        )),
      ];
    };
    vi.clearAllMocks();
    for (const id of [String(FAMILY), 'abc']) {
      for (const res of await attempts(id)) {
        expect([res.status, res.body]).toEqual([404, { message: 'Verificación no encontrada' }]);
      }
    }
    // Solo se buscó a quien pide.
    for (const [{ where }] of usuario.findUnique.mock.calls) expect(where.publicId).toBe(publicIdOf(ADMIN));
    expect(usuario.findFirst).not.toHaveBeenCalled();
    expect(fotoDni.findFirst).not.toHaveBeenCalled();
    for (const res of await attempts(publicIdOf(999))) expect(res.status).toBe(404);
    expect(photos).toHaveLength(1);
  });

  it('muestra la ficha y la foto sin caché, y no la sirve por /media', async () => {
    await upload(FAMILY, dniPhoto);
    expect((await call('GET', 'verifications/count', ADMIN)).body).toEqual({ pending: 1 });
    const { items } = (await call('GET', 'verifications', ADMIN)).body;
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ userId: publicIdOf(FAMILY), autoResult: 'COINCIDE', childrenCount: 1 });
    expect(items[0]).not.toHaveProperty('dni');

    const { body } = await call('GET', `verifications/${publicIdOf(FAMILY)}`, ADMIN);
    expect(body).toMatchObject({ userId: publicIdOf(FAMILY), account: ACCOUNT, status: 'EN_REVISION', hasPhoto: true, version: 1 });
    expect(body.children.map((c) => c.id)).toEqual([publicIdOf(1)]);

    const res = await fetch(`${base}/api/verifications/${publicIdOf(FAMILY)}/photo`, { headers: cookie(ADMIN) });
    expect(res.status).toBe(200);
    expect(Object.fromEntries(res.headers)).toMatchObject({
      'content-type': 'image/jpeg',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'content-disposition': 'inline',
    });
    expect(res.headers.get('etag')).toBeNull();
    expect((await sharp(Buffer.from(await res.arrayBuffer())).metadata()).width).toBe(2400);
    expect(logs.join()).toContain('identity.photo.view');
    expect(logs.join()).not.toMatch(/Lucía|Muñoz|1234567/);

    for (const path of [`${FAMILY}`, `fotos_dni/${FAMILY}`, `${FAMILY}.jpg`]) {
      expect((await fetch(`${base}/media/${path}`, { headers: cookie(ADMIN) })).status).toBe(404);
    }
  });

  it('aprobar borra la foto, aprueba a los chicos de esa cuenta y marca sus hojas', async () => {
    waitingPhoto(FAMILY, { changedAt: new Date() });
    expect((await post('approve', { version: 1 })).status).toBe(200);
    expect(identityOf(FAMILY)).toMatchObject({
      status: 'VERIFICADA',
      changedAt: null,
      decidedById: ADMIN,
      version: 2,
    });
    expect(photos).toEqual([]);
    expect(people.map((p) => Boolean(p.approvedAt))).toEqual([true, true, false]);
    const keys = sheets.markSheets.mock.calls[0][1];
    expect(keys).toEqual(expect.arrayContaining(sheets.stageKeys('baqueanos')));
    expect(sheets.flushSheets).toHaveBeenCalledTimes(1);
    expect((await post('approve', { version: 1 })).body.code).toBe('CONFLICT');
  });

  it('no aprueba lo que el ADMIN no vio', async () => {
    waitingPhoto();
    // La familia manda otra foto mientras el ADMIN aprueba la anterior.
    const [sent, decided] = await Promise.all([upload(FAMILY, dniPhoto), post('approve', { version: 1 })]);
    expect([sent.status, decided.status].sort()).toEqual([200, 409]);
    const again = await Promise.all([post('retry', { version: 2, reason: 'BORROSA' }), post('approve', { version: 2 })]);
    expect(again.map((r) => r.status).sort()[1]).toBe(409);

    // Los datos cambian con la ficha abierta, haya o no una verificación empezada.
    await db.$transaction((tx) => resetIdentity(tx, OTHER));
    const res = await post('in-person', { version: 0, confirmed: true }, OTHER);
    expect([res.status, res.body.code]).toEqual([409, 'CONFLICT']);
  });

  it('no verifica a quien no cumplió 18 según sus datos, ni sin foto', async () => {
    waitingPhoto(MINOR);
    expect((await post('approve', { version: 1 }, MINOR)).body.code).toBe('UNDERAGE');
    expect((await post('in-person', { version: 1, confirmed: true }, MINOR)).status).toBe(409);
    expect(photos).toHaveLength(1);
    expect((await post('approve', { version: 0 })).status).toBe(409);
    expect((await post('approve', { version: 0 }, EDITOR)).status).toBe(404);
  });

  it('pide otra foto con un motivo y borra la que había', async () => {
    waitingPhoto();
    expect((await post('retry', { version: 1, reason: 'porque sí' })).status).toBe(400);
    expect((await post('retry', { version: 1, reason: 'BORROSA' })).status).toBe(200);
    expect(identityOf(FAMILY)).toMatchObject({ status: 'OTRA_FOTO', reason: 'BORROSA', autoResult: null });
    expect(photos).toEqual([]);
    expect(people[0].approvedAt).toBeNull();
  });

  it('en persona verifica con o sin foto, si lo confirma', async () => {
    expect((await post('in-person', { version: 0 })).status).toBe(400);
    expect((await post('in-person', { version: 0, confirmed: true })).status).toBe(200);
    expect(identityOf(FAMILY)).toMatchObject({ status: 'VERIFICADA', method: 'EN_PERSONA', version: 1 });
    waitingPhoto(OTHER);
    expect((await post('in-person', { version: 1, confirmed: true }, OTHER)).status).toBe(200);
    expect(photos).toEqual([]);
  });

  it('cambiar los datos después de verificar lo deja en la lista hasta que vuelva a hacerlo', async () => {
    waitingPhoto();
    await post('approve', { version: 1 });
    await db.$transaction((tx) => resetIdentity(tx, FAMILY));
    expect(identityOf(FAMILY)).toMatchObject({ status: 'FALTA', version: 3 });
    const { items } = (await call('GET', 'verifications', ADMIN)).body;
    expect(items[0]).toMatchObject({ userId: publicIdOf(FAMILY), status: 'FALTA' });
    expect(items[0].changedAt).not.toBeNull();
  });

  it('a los 30 días no se ve, no se aprueba y la limpieza la borra', async () => {
    waitingPhoto(FAMILY, { submittedAt: new Date(Date.now() - 30 * DAY) });
    waitingPhoto(OTHER, { submittedAt: new Date(Date.now() - 29 * DAY) });
    expect(identityView(identityOf(FAMILY))).toMatchObject({ status: 'FALTA', reason: 'VENCIDA' });
    expect(canAddMembers(identityOf(FAMILY))).toBe(false);
    expect((await call('GET', `verifications/${publicIdOf(FAMILY)}/photo`, ADMIN)).status).toBe(404);
    expect((await call('GET', `verifications/${publicIdOf(FAMILY)}`, ADMIN)).body).toMatchObject({
      status: 'FALTA',
      autoResult: null,
      hasPhoto: false,
    });
    expect((await post('approve', { version: 1 })).status).toBe(409);

    expect(await purgeExpiredPhotos()).toBe(1);
    expect(photos.map((p) => p.userId)).toEqual([OTHER]);
    expect(identityOf(FAMILY)).toMatchObject({ status: 'FALTA', reason: 'VENCIDA', version: 2 });
    expect(identityOf(OTHER).status).toBe('EN_REVISION');
  });
});

it('borrar la cuenta borra la verificación y la foto en la base', () => {
  const schema = fs.readFileSync(require.resolve('../prisma/schema.prisma'), 'utf8');
  const model = (name) => schema.split(`model ${name} {`)[1].split('\n}')[0];
  expect(model('VerificacionIdentidad')).toMatch(/"titular".*onDelete: Cascade/);
  expect(model('FotoDni')).toMatch(/verificacion .*onDelete: Cascade/);
});
