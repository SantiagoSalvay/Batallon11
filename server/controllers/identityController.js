const sharp = require('sharp');
const prisma = require('../config/prisma');
const { audit } = require('../utils/auditLog');
const { decrypt, encryptBytes } = require('../utils/cryptoAtRest');
const { readDniCode, compareDni } = require('../utils/dniCode');
const { identityView, isVerified } = require('../utils/identity');
const { isoDay, ageFrom } = require('../utils/memberView');
const { lockAccount } = require('../utils/memberChanges');
const { isRegistrationOpen } = require('../utils/registration');
const { version: textsVersion } = require('../../shared/legal.json');

const PHOTO_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_PIXELS = 25_000_000;
const STORED_EDGE = 2600;

// Cada foto en proceso ocupa memoria: pocas a la vez, unas más en espera y el resto reintenta.
const MAX_ACTIVE = 2;
const MAX_WAITING = 4;
let active = 0;
const waiting = [];

class Rejection extends Error {
  constructor(status, body) {
    super(body.message);
    Object.assign(this, { status, body });
  }
}

const photoError = (message) =>
  new Rejection(400, {
    message: 'Datos de entrada inválidos.',
    errors: [{ field: 'photo', message }],
  });

const reply = (res, next) => (err) =>
  err instanceof Rejection ? res.status(err.status).json(err.body) : next(err);

async function withSlot(work) {
  if (active < MAX_ACTIVE) active += 1;
  else if (waiting.length < MAX_WAITING) await new Promise((resolve) => waiting.push(resolve));
  else {
    const message = 'Hay muchas fotos en proceso. Probá de nuevo en un minuto.';
    throw new Rejection(503, { message });
  }
  try {
    return await work();
  } finally {
    // El lugar pasa directo a quien espera.
    const nextInLine = waiting.shift();
    if (nextInLine) nextInLine();
    else active -= 1;
  }
}

function requireOpenRegistration(_req, res, next) {
  if (isRegistrationOpen()) return next();
  return res
    .status(403)
    .json({ code: 'REGISTRATION_CLOSED', message: 'El registro todavía no está abierto.' });
}

async function loadSubmittable(db, userId) {
  const [account, row] = await Promise.all([
    db.datosRegistrado.findUnique({ where: { userId } }),
    db.verificacionIdentidad.findUnique({ where: { userId } }),
  ]);
  if (!account || ageFrom(account.birthDate) < 18) {
    const message = 'La cuenta tiene que ser de una persona de 18 años o más. Escribile al batallón.';
    throw new Rejection(403, { message });
  }
  if (isVerified(row)) throw new Rejection(409, { message: 'Tu cuenta ya está verificada.' });
  return account;
}

/** Antes de recibir el archivo: no se procesa una foto que no se va a guardar. */
function requireSubmittable(req, res, next) {
  loadSubmittable(prisma, req.user.id).then(() => next(), reply(res, next));
}

/** Comprueba el contenido real y el tamaño sin decodificar la imagen. */
async function checkPhoto(buffer) {
  const { fileTypeFromBuffer } = await import('file-type');
  const type = await fileTypeFromBuffer(buffer);
  if (!PHOTO_TYPES.has(type?.mime)) throw photoError('Subí una foto en formato JPG, PNG o WebP.');
  const { width, height } = await sharp(buffer, { limitInputPixels: false })
    .metadata()
    .catch(() => {
      throw photoError('No pudimos abrir la foto. Probá con otra.');
    });
  if (width * height > MAX_PIXELS) {
    throw photoError('La foto es demasiado grande. Sacala con menos resolución.');
  }
}

/** Copia sin metadatos (traen la ubicación), derecha y con el tamaño justo para revisarla. */
const storedPhoto = (buffer) =>
  sharp(buffer, { failOn: 'error', limitInputPixels: MAX_PIXELS })
    .rotate()
    .resize({ width: STORED_EDGE, height: STORED_EDGE, fit: 'inside', withoutEnlargement: true })
    .flatten({ background: '#fff' })
    .jpeg({ quality: 85 })
    .toBuffer()
    .catch(() => {
      throw photoError('No pudimos abrir la foto. Probá con otra.');
    });

/** Deja la cuenta en revisión. `prepare` recibe los datos ya bloqueados. */
function submit(userId, prepare) {
  return prisma.$transaction(async (tx) => {
    await lockAccount(tx, userId);
    const account = await loadSubmittable(tx, userId);
    const now = new Date();
    const { dataEncrypted, ...fields } = prepare(account, now);
    const data = {
      status: 'EN_REVISION',
      autoResult: null,
      autoDiffs: [],
      reason: null,
      submittedAt: now,
      decidedAt: null,
      decidedById: null,
      ...fields,
    };
    const row = await tx.verificacionIdentidad.upsert({
      where: { userId },
      create: { userId, version: 1, ...data },
      update: { version: { increment: 1 }, ...data },
    });
    await tx.fotoDni.deleteMany({ where: { userId } });
    if (dataEncrypted) await tx.fotoDni.create({ data: { userId, dataEncrypted, createdAt: now } });
    return row;
  });
}

async function submitPhoto(req, res, next) {
  try {
    if (!req.file) throw photoError('Elegí la foto de tu DNI.');
    const { buffer } = req.file;
    const { read, dataEncrypted } = await withSlot(async () => {
      await checkPhoto(buffer);
      const photo = await storedPhoto(buffer);
      return { read: await readDniCode(buffer), dataEncrypted: encryptBytes(photo) };
    });

    // Se compara con los datos de este momento: pudo corregirlos mientras se leía la foto.
    const row = await submit(req.user.id, (account, now) => ({
      method: 'FOTO',
      dataEncrypted,
      consentAt: now,
      textsVersion,
      ...compareDni(read, {
        firstName: account.firstName,
        lastName: account.lastName,
        dni: decrypt(account.dniEncrypted),
        birthDate: isoDay(account.birthDate),
      }),
    }));
    audit(req, 'identity.photo.submit');
    res.json({ identity: identityView(row) });
  } catch (err) {
    reply(res, next)(err);
  }
}

async function chooseInPerson(req, res, next) {
  try {
    const row = await submit(req.user.id, () => ({ method: 'EN_PERSONA' }));
    audit(req, 'identity.in_person.choose');
    res.json({ identity: identityView(row) });
  } catch (err) {
    reply(res, next)(err);
  }
}

module.exports = { requireOpenRegistration, requireSubmittable, submitPhoto, chooseInPerson };
