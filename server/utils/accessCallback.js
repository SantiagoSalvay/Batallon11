const crypto = require('crypto');
const prisma = require('../config/prisma');
const { COOKIE_CALLBACK, callbackCookieOptions } = require('../config/cookies');
const { safeCompare } = require('../middleware/csrf');
const { setSealedCookie, readSealedCookie } = require('./sealedCookie');

const CALLBACK_MS = 30 * 60 * 1000;

const FAMILY = ['MEMBER'];
const ADMIN = ['ADMIN'];
const CONTENT = ['ADMIN', 'EDITOR'];
const STAGE_CONTENT = ['ADMIN', 'EDITOR', 'COORDINATOR'];
const PEOPLE = ['ADMIN', 'COORDINATOR'];

// Las únicas direcciones a las que se vuelve después de entrar, con los roles de client/src/App.jsx.
const PAGES = new Map([
  ['/mi-familia', FAMILY],
  ['/mi-familia/mis-datos', FAMILY],
  ['/mi-familia/uniformes', FAMILY],
  ['/mi-familia/campamentos', FAMILY],
  ['/admin', STAGE_CONTENT],
  ['/admin/publicaciones', CONTENT],
  ['/admin/publicaciones-etapa', STAGE_CONTENT],
  ['/admin/galeria', CONTENT],
  ['/admin/galeria-etapa', STAGE_CONTENT],
  ['/admin/eventos', CONTENT],
  ['/admin/registrados', ADMIN],
  ['/admin/verificar', ADMIN],
  ['/admin/chicos', PEOPLE],
  ['/admin/asistencia', PEOPLE],
  ['/admin/uniformes', ['ADMIN', 'UNIFORMS']],
]);
const HOMES = { MEMBER: '/mi-familia', UNIFORMS: '/admin/uniformes' };

function destinationFor(role, to) {
  return PAGES.get(to)?.includes(role) ? to : (HOMES[role] ?? '/admin');
}

/** Deja la cookie y devuelve el identificador que va en la dirección. */
function issueCallback(res, to) {
  const id = crypto.randomBytes(32).toString('base64url');
  const data = { id, to: PAGES.has(to) ? to : null };
  setSealedCookie(res, COOKIE_CALLBACK, data, { ...callbackCookieOptions(), maxAge: CALLBACK_MS });
  return id;
}

/** { id, to } si el identificador es el de la cookie de este navegador; si no, null. */
function matchCallback(req, id) {
  const saved = readSealedCookie(req, COOKIE_CALLBACK);
  return saved && safeCompare(saved.id, id) ? saved : null;
}

const jtiOf = ({ id }) => `acceso:${id}`;

async function isCallbackUsed(saved) {
  return Boolean(await prisma.jtiAccesoRevocado.findUnique({ where: { jti: jtiOf(saved) } }));
}

/** false si otro pedido lo usó primero. La fila dura más que la cookie; la limpieza diaria la borra. */
async function consumeCallback(res, saved) {
  try {
    await prisma.jtiAccesoRevocado.create({
      data: { jti: jtiOf(saved), expiresAt: new Date(Date.now() + CALLBACK_MS) },
    });
  } catch (err) {
    if (err.code === 'P2002') return false;
    throw err;
  }
  res.clearCookie(COOKIE_CALLBACK, callbackCookieOptions());
  return true;
}

module.exports = { destinationFor, issueCallback, matchCallback, isCallbackUsed, consumeCallback };
