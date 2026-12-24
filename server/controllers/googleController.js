const crypto = require('crypto');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const prisma = require('../config/prisma');
const {
  COOKIE_GOOGLE_FLOW,
  COOKIE_GOOGLE_PENDING,
  googleCookieOptions,
} = require('../config/cookies');
const { safeCompare } = require('../middleware/csrf');
const { encrypt, decrypt } = require('../utils/cryptoAtRest');
const { audit } = require('../utils/auditLog');
const { isRegistrationOpen } = require('../utils/registration');
const { usersReady } = require('../lib/syncUsers');
const { startSession, publicUser, newMember } = require('./authController');

// https://accounts.google.com/.well-known/openid-configuration
const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const KEYS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];

const FLOW_MS = 10 * 60 * 1000;
const PENDING_MS = 15 * 60 * 1000;

class GoogleRejection extends Error {}

/** null si faltan las claves. La dirección de vuelta nunca sale del pedido. */
function googleConfig() {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;
  const site = (process.env.CLIENT_URL || process.env.AMPLIFY_APP_URL || 'http://localhost:5173')
    .split(',')[0]
    .trim()
    .replace(/\/+$/, '');
  return { clientId, clientSecret, redirectUri: `${site}/api/auth/google/callback` };
}

function setSealedCookie(res, name, data, maxAge) {
  const value = encrypt(JSON.stringify({ ...data, name, expiresAt: Date.now() + maxAge }));
  res.cookie(name, value, { ...googleCookieOptions(), maxAge });
}

/** null si la cookie falta, venció, es de otro uso o no la escribió este servidor. */
function readSealedCookie(req, name) {
  const value = req.cookies?.[name];
  // decrypt() devuelve tal cual lo que no está cifrado: sin este control se podría inventar una.
  if (!/^[\w-]{16}\.[\w-]{22}\.[\w-]+$/.test(value)) return null;
  try {
    const data = JSON.parse(decrypt(value));
    return data.name === name && data.expiresAt > Date.now() ? data : null;
  } catch {
    return null;
  }
}

const randomToken = () => crypto.randomBytes(32).toString('base64url');

async function googleJson(url, options) {
  const res = await fetch(url, { ...options, signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new GoogleRejection(`http_${res.status}`);
  return res.json();
}

/**
 * Google permite confiar en el id_token sin mirar la firma cuando llega directo por TLS.
 * Se verifica igual: es un pedido más y no deja todo apoyado en el canal.
 */
async function verifyIdToken(idToken, { clientId, nonce }) {
  const kid = jwt.decode(idToken, { complete: true })?.header.kid;
  const { keys } = await googleJson(KEYS_URL);
  const key = keys.find((k) => k.kid === kid);
  if (!key) throw new GoogleRejection('unknown_key');
  const claims = jwt.verify(idToken, crypto.createPublicKey({ key, format: 'jwk' }), {
    algorithms: ['RS256'],
    issuer: ISSUERS,
    audience: clientId,
    nonce,
    clockTolerance: 60,
  });
  // jsonwebtoken acepta un token sin exp.
  if (!claims.exp || !claims.sub) throw new GoogleRejection('claims');
  if (claims.email_verified !== true || !claims.email) throw new GoogleRejection('email_not_verified');
  return claims;
}

async function fetchProfile(code, flow, { clientId, clientSecret, redirectUri }) {
  const tokens = await googleJson(TOKEN_URL, {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      code_verifier: flow.verifier,
    }),
  });
  const claims = await verifyIdToken(tokens.id_token, { clientId, nonce: flow.nonce });
  return {
    sub: claims.sub,
    email: claims.email.trim().toLowerCase(),
    firstName: (claims.given_name ?? '').slice(0, 80),
    lastName: (claims.family_name ?? '').slice(0, 80),
  };
}

function status(_req, res) {
  res.json({ enabled: Boolean(googleConfig()) });
}

async function start(req, res, next) {
  try {
    const config = googleConfig();
    if (!config) return res.status(404).json({ message: 'El ingreso con Google no está disponible.' });

    const { intent } = req.body;
    const flow = { intent, state: randomToken(), nonce: randomToken(), verifier: randomToken() };
    if (intent === 'link') {
      if (!req.user) return res.status(401).json({ message: 'Sesión requerida' });
      const user = await prisma.usuario.findUnique({ where: { id: req.user.id } });
      if (user?.role !== 'MEMBER' || user.totpEnabled) {
        return res.status(403).json({ message: 'No autorizado' });
      }
      // La sesión es Strict y no viaja al volver de Google: quién vincula queda acá.
      Object.assign(flow, { userId: user.id, tokenVersion: user.tokenVersion });
    }

    setSealedCookie(res, COOKIE_GOOGLE_FLOW, flow, FLOW_MS);
    const query = new URLSearchParams({
      client_id: config.clientId,
      redirect_uri: config.redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state: flow.state,
      nonce: flow.nonce,
      code_challenge: crypto.createHash('sha256').update(flow.verifier).digest('base64url'),
      code_challenge_method: 'S256',
      // En un celular compartido, que se pueda elegir la cuenta.
      prompt: 'select_account',
    });
    res.json({ url: `${AUTH_URL}?${query}` });
  } catch (err) {
    next(err);
  }
}

/** Un state sirve una sola vez, aunque alguien guarde la cookie. La limpieza diaria borra la fila. */
async function consumeState(state) {
  try {
    await prisma.jtiAccesoRevocado.create({
      data: { jti: `google:${state}`, expiresAt: new Date(Date.now() + FLOW_MS) },
    });
  } catch (err) {
    throw err.code === 'P2002' ? new GoogleRejection('reused') : err;
  }
}

async function finishLogin(req, res, { profile, bySub, byEmail }) {
  if (bySub) {
    await startSession(req, res, bySub, 'google');
    return '/mi-familia';
  }
  // Nunca se unen solas: el registro no verifica emails y alguien pudo usar uno ajeno.
  if (byEmail) return '/iniciar-sesion?google=cuenta-existente';
  if (!isRegistrationOpen()) return '/iniciar-sesion?google=cerrado';
  setSealedCookie(res, COOKIE_GOOGLE_PENDING, profile, PENDING_MS);
  return '/registro?google=1';
}

async function finishLink(req, flow, { profile, bySub }) {
  if (req.user && req.user.id !== flow.userId) throw new GoogleRejection('other_session');
  if (bySub) {
    return bySub.id === flow.userId ? '/mi-familia?google=vinculada' : '/mi-familia?google=en-uso';
  }
  try {
    const { count } = await prisma.usuario.updateMany({
      where: {
        id: flow.userId,
        tokenVersion: flow.tokenVersion,
        role: 'MEMBER',
        totpEnabled: false,
        googleSub: null,
      },
      data: { googleSub: profile.sub },
    });
    if (count !== 1) throw new GoogleRejection('not_linkable');
  } catch (err) {
    if (err.code === 'P2002') return '/mi-familia?google=en-uso';
    throw err;
  }
  audit(req, 'auth.google.linked', { userId: flow.userId });
  return '/mi-familia?google=vinculada';
}

async function callback(req, res) {
  const flow = readSealedCookie(req, COOKIE_GOOGLE_FLOW);
  res.clearCookie(COOKIE_GOOGLE_FLOW, googleCookieOptions());
  const isLink = flow?.intent === 'link';
  let target;
  try {
    const config = googleConfig();
    if (!config) throw new GoogleRejection('disabled');
    if (!flow || !safeCompare(flow.state, req.query.state)) throw new GoogleRejection('state');
    await consumeState(flow.state);
    // Sin código: la persona canceló en la pantalla de Google.
    if (typeof req.query.code !== 'string') throw new GoogleRejection('no_code');

    const profile = await fetchProfile(req.query.code, flow, config);
    await usersReady();
    const [bySub, byEmail] = await Promise.all([
      prisma.usuario.findUnique({ where: { googleSub: profile.sub } }),
      prisma.usuario.findUnique({ where: { email: profile.email } }),
    ]);
    const isTeam =
      profile.email.endsWith('@batallon11.com') ||
      [bySub, byEmail].some((user) => user && user.role !== 'MEMBER') ||
      bySub?.totpEnabled;

    if (isTeam) {
      audit(req, 'auth.google.failed', { reason: 'team' });
      target = isLink ? '/mi-familia?google=error' : '/iniciar-sesion?google=equipo';
    } else if (isLink) {
      target = await finishLink(req, flow, { profile, bySub });
    } else {
      target = await finishLogin(req, res, { profile, bySub, byEmail });
    }
  } catch (err) {
    // Solo el tipo de error: el mensaje podría traer datos de la persona.
    const reason = err instanceof GoogleRejection ? err.message : `${err.name} ${err.code ?? ''}`.trim();
    audit(req, 'auth.google.failed', { reason });
    target = isLink ? '/mi-familia?google=error' : '/iniciar-sesion?google=error';
  }
  res.redirect(303, target);
}

function pending(req, res) {
  const data = readSealedCookie(req, COOKIE_GOOGLE_PENDING);
  if (!data) return res.status(404).json({ message: 'No hay un registro con Google en curso.' });
  res.json({ email: data.email, firstName: data.firstName, lastName: data.lastName });
}

async function register(req, res, next) {
  try {
    const data = readSealedCookie(req, COOKIE_GOOGLE_PENDING);
    if (!data) {
      return res
        .status(410)
        .json({ message: 'Pasó demasiado tiempo. Tocá "Continuar con Google" otra vez.' });
    }

    await usersReady();
    // Nadie conoce esta contraseña: la cuenta entra solo con Google.
    const passwordHash = await bcrypt.hash(randomToken(), 10);
    let user;
    try {
      user = await prisma.usuario.create({
        data: newMember({ ...req.body, email: data.email, googleSub: data.sub, passwordHash }),
      });
    } catch (err) {
      if (err.code !== 'P2002') throw err;
      res.clearCookie(COOKIE_GOOGLE_PENDING, googleCookieOptions());
      return res.status(409).json({ message: 'Ya hay una cuenta con ese email o ese Google. Iniciá sesión.' });
    }
    audit(req, 'auth.register', { newUserId: user.id, method: 'google' });
    await startSession(req, res, user, 'google');
    res.status(201).json({ ok: true, user: publicUser(user) });
  } catch (err) {
    next(err);
  }
}

module.exports = { status, start, callback, pending, register };
