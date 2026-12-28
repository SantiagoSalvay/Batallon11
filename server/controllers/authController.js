const bcrypt = require('bcrypt');
const crypto = require('crypto');
const { verifySync } = require('otplib');
const prisma = require('../config/prisma');
const {
  signAccessToken,
  verifyAccessToken,
  newJti,
  hashRefresh,
  randomRefreshRaw,
} = require('../utils/tokens');
const {
  COOKIE_ACCESS,
  COOKIE_REFRESH,
  COOKIE_CSRF,
  COOKIE_GOOGLE_FLOW,
  accessCookieOptions,
  refreshCookieOptions,
  csrfCookieOptions,
  googleCookieOptions,
  clearCookieOptions,
  readCookie,
} = require('../config/cookies');
const { ensureCsrfCookie, generateCsrfValue } = require('../middleware/csrf');
const { encrypt, decrypt } = require('../utils/cryptoAtRest');
const { verifyTotpAntiReplay } = require('../utils/totpSecurity');
const { audit, maskEmail } = require('../utils/auditLog');
const {
  destinationFor,
  issueCallback,
  matchCallback,
  isCallbackUsed,
  consumeCallback,
} = require('../utils/accessCallback');
const { usersReady } = require('../lib/syncUsers');
const { version: textsVersion } = require('../../shared/legal.json');

// Hash bcrypt válido y del mismo costo que los reales: con uno mal formado,
// compare() vuelve al instante y el tiempo delata qué emails existen.
const DUMMY_HASH = bcrypt.hashSync(crypto.randomBytes(16).toString('hex'), 10);

// Dos pestañas pueden renovar a la vez con el mismo token; eso no es un robo.
const REFRESH_RACE_MS = 30_000;

// Piso de duración del registro: tapa lo que tarda el alta, que un email repetido no hace.
const REGISTER_MIN_MS = 600;

async function verifyTurnstileIfConfigured(token, remoteip) {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret) return true;
  // Solo exigir widget Turnstile si TURNSTILE_ENFORCE=true (secret solo no alcanza)
  if (process.env.TURNSTILE_ENFORCE !== 'true') return true;
  if (!token) return false;
  const body = new URLSearchParams();
  body.set('secret', secret);
  body.set('response', token);
  if (remoteip) body.set('remoteip', remoteip);
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
  const data = await res.json();
  return data.success === true;
}

async function uniformLoginDelay(ms = 80) {
  await new Promise((r) => setTimeout(r, ms + Math.floor(Math.random() * 60)));
}

function setAccessCookie(res, token) {
  res.cookie(COOKIE_ACCESS, token, accessCookieOptions());
}

function setRefreshCookie(res, raw) {
  res.cookie(COOKIE_REFRESH, raw, refreshCookieOptions());
}

function clearAuthCookies(res) {
  res.clearCookie(COOKIE_ACCESS, clearCookieOptions());
  res.clearCookie(COOKIE_REFRESH, { ...refreshCookieOptions(), maxAge: 0 });
}

/** En una compu compartida, un trámite de Google a medias no puede pasar a la persona siguiente. */
function clearGoogleCookie(req, res) {
  if (req.cookies?.[COOKIE_GOOGLE_FLOW]) res.clearCookie(COOKIE_GOOGLE_FLOW, googleCookieOptions());
}

async function persistRefreshSession(userId, rawRefresh, req) {
  const tokenHash = hashRefresh(rawRefresh);
  const jti = newJti();
  const days = Number(process.env.REFRESH_TOKEN_DAYS || 7);
  const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  await prisma.sesionRefresco.create({
    data: {
      userId,
      tokenHash,
      jti,
      expiresAt,
      ip: req.ip || null,
      userAgent: req.get('user-agent')?.slice(0, 512) || null,
    },
  });
  return jti;
}

/** Deja la sesión iniciada. La usan el ingreso con contraseña y el de Google. */
async function startSession(req, res, user, method = 'password') {
  const accessToken = signAccessToken(user, newJti());
  const rawRefresh = randomRefreshRaw();
  await persistRefreshSession(user.id, rawRefresh, req);

  clearGoogleCookie(req, res);
  ensureCsrfCookie(req, res);
  setAccessCookie(res, accessToken);
  setRefreshCookie(res, rawRefresh);

  await prisma.jtiAccesoRevocado.deleteMany({
    where: { expiresAt: { lt: new Date() } },
  });

  audit(req, 'auth.login.success', { userId: user.id, role: user.role, method });
}

function publicUser(user) {
  return {
    id: user.publicId,
    email: user.email,
    name: user.name,
    role: user.role,
    stageSlug: user.stageSlug ?? null,
  };
}

/** Datos personales de una cuenta de familia; el consentimiento ya lo exigió el esquema. */
function newPersonalData({ dni, birthDate, ...personal }) {
  const now = new Date();
  return {
    ...personal,
    dniEncrypted: encrypt(dni),
    birthDate: new Date(birthDate),
    textsVersion,
    termsAt: now,
    consentAt: now,
    consentBy: 'TITULAR',
  };
}

function newMember({ email, passwordHash, ...personal }) {
  return {
    email,
    password: passwordHash,
    name: personal.firstName,
    role: 'MEMBER',
    datosRegistrado: { create: newPersonalData(personal) },
  };
}

/** Identifica al formulario abierto. No es una barrera de acceso: lo recibe cualquiera. */
function callback(req, res) {
  res.json({ callback: issueCallback(res, req.body.to) });
}

/** Lo guardado al abrir el formulario, o null si ya respondió 409: igual exista o no la cuenta. */
async function readCallback(req, res) {
  const saved = matchCallback(req, req.body.callback);
  if (saved && !(await isCallbackUsed(saved))) return saved;
  rejectCallback(res);
  return null;
}

function rejectCallback(res) {
  res.status(409).json({
    code: 'CALLBACK_INVALID',
    message: 'Pasó mucho tiempo desde que abriste esta página. Recargala y probá de nuevo.',
  });
}

// El "gate token" se eliminó: se emitía por un endpoint público, así que
// cualquiera podía obtener uno y no agregaba ninguna barrera real. El acceso
// se apoya en la contraseña (bcrypt), el TOTP opcional, el rate limit y el
// slow-down de /api/auth/login.
async function login(req, res, next) {
  try {
    const body = req.validatedBody || req.body;
    const saved = await readCallback(req, res);
    if (!saved) return;

    const turnstileOk = await verifyTurnstileIfConfigured(body.turnstileToken, req.ip);
    if (!turnstileOk) {
      await uniformLoginDelay(120);
      audit(req, 'auth.login.failed', { reason: 'turnstile' });
      return res.status(400).json({ message: 'Verificación anti-bot fallida.' });
    }

    const { email, password, totpCode } = body;

    await usersReady();
    const userFull = await prisma.usuario.findUnique({ where: { email } });
    const hash = userFull?.password || DUMMY_HASH;
    const ok = await bcrypt.compare(password, hash);

    if (!userFull || !ok) {
      await uniformLoginDelay(140);
      audit(req, 'auth.login.failed', { email: maskEmail(email) });
      return res.status(401).json({ message: 'Credenciales inválidas' });
    }

    if (userFull.totpEnabled) {
      if (!userFull.totpSecret) {
        return res.status(500).json({ message: 'MFA mal configurado' });
      }
      if (!totpCode) {
        await uniformLoginDelay(120);
        return res.status(401).json({
          message: 'Credenciales inválidas',
          code: 'MFA_REQUIRED',
        });
      }

      let rawSecret;
      try {
        rawSecret = decrypt(userFull.totpSecret);
      } catch {
        await uniformLoginDelay(120);
        audit(req, 'auth.login.failed', { userId: userFull.id, reason: 'totp_decrypt' });
        return res.status(401).json({ message: 'Credenciales inválidas' });
      }

      const totpResult = verifySync({
        token: totpCode,
        secret: rawSecret,
        epochTolerance: 30, // un código de margen por relojes desfasados
      });
      if (!totpResult.valid) {
        await uniformLoginDelay(120);
        audit(req, 'auth.login.failed', { userId: userFull.id, reason: 'totp_invalid' });
        return res.status(401).json({ message: 'Credenciales inválidas' });
      }

      const notReplay = await verifyTotpAntiReplay(userFull.id, totpCode);
      if (!notReplay) {
        await uniformLoginDelay(120);
        audit(req, 'auth.login.failed', { userId: userFull.id, reason: 'totp_replay' });
        return res.status(401).json({ message: 'Credenciales inválidas' });
      }
    }

    // Antes de abrir la sesión: de dos envíos a la vez, entra uno solo.
    if (!(await consumeCallback(res, saved))) return rejectCallback(res);
    await startSession(req, res, userFull);
    res.json({
      ok: true,
      user: publicUser(userFull),
      redirectTo: destinationFor(userFull.role, saved.to),
    });
  } catch (err) {
    next(err);
  }
}

async function register(req, res, next) {
  try {
    const { email, password, callback: _callback, ...person } = req.body;
    const saved = await readCallback(req, res);
    if (!saved) return;
    // Antes de buscar el email: se consume igual exista o no.
    if (!(await consumeCallback(res, saved))) return rejectCallback(res);

    await usersReady();
    const started = Date.now();
    const existing = await prisma.usuario.findUnique({ where: { email }, select: { id: true } });
    const hash = await bcrypt.hash(password, 10);

    if (!existing) {
      try {
        const user = await prisma.usuario.create({
          data: newMember({ ...person, email, passwordHash: hash }),
          select: { id: true },
        });
        audit(req, 'auth.register', { newUserId: user.id });
      } catch (err) {
        // Otro registro ganó la carrera por el mismo email: es un email repetido más.
        if (err.code !== 'P2002') throw err;
      }
    }

    await new Promise((r) => setTimeout(r, started + REGISTER_MIN_MS - Date.now()));
    res.status(201).json({ ok: true });
  } catch (err) {
    next(err);
  }
}

async function refresh(req, res, next) {
  try {
    const raw = readCookie(req, COOKIE_REFRESH);
    if (!raw) {
      return res.status(401).json({ message: 'Refresh requerido' });
    }

    const h = hashRefresh(raw);
    let rawNew;
    let user;

    try {
      const result = await prisma.$transaction(async (tx) => {
        const session = await tx.sesionRefresco.findFirst({
          where: {
            tokenHash: h,
            revokedAt: null,
            expiresAt: { gt: new Date() },
          },
          include: {
            usuario: true,
          },
        });

        if (!session) throw new Error('REUSE_DETECTED');

        const { count } = await tx.sesionRefresco.updateMany({
          where: { id: session.id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        if (count !== 1) throw new Error('REUSE_DETECTED');

        const nextRaw = randomRefreshRaw();
        const days = Number(process.env.REFRESH_TOKEN_DAYS || 7);
        await tx.sesionRefresco.create({
          data: {
            userId: session.userId,
            tokenHash: hashRefresh(nextRaw),
            jti: newJti(),
            expiresAt: new Date(Date.now() + days * 24 * 60 * 60 * 1000),
            ip: req.ip || null,
            userAgent: req.get('user-agent')?.slice(0, 512) || null,
          },
        });

        return { rawNew: nextRaw, user: session.usuario };
      });

      rawNew = result.rawNew;
      user = result.user;
    } catch (err) {
      if (err.message === 'REUSE_DETECTED') {
        // Fuera de la transacción: adentro, el throw revertía la revocación.
        const reused = await prisma.sesionRefresco.findFirst({
          where: { tokenHash: h, revokedAt: { not: null } },
        });
        const isRace = reused && Date.now() - reused.revokedAt.getTime() < REFRESH_RACE_MS;
        if (!isRace) {
          clearAuthCookies(res);
          if (reused) {
            await prisma.$transaction([
              prisma.sesionRefresco.deleteMany({ where: { userId: reused.userId } }),
              prisma.usuario.update({
                where: { id: reused.userId },
                data: { tokenVersion: { increment: 1 } },
              }),
            ]);
            audit(req, 'auth.refresh.reuse_detected', { userId: reused.userId });
          }
        }
        return res.status(401).json({
          message: 'Sesión inválida. Iniciá sesión nuevamente.',
        });
      }
      throw err;
    }

    const accessJti = newJti();
    const accessToken = signAccessToken(user, accessJti);
    setAccessCookie(res, accessToken);
    setRefreshCookie(res, rawNew);
    ensureCsrfCookie(req, res);

    res.json({
      ok: true,
      user: publicUser(user),
    });
  } catch (err) {
    next(err);
  }
}

async function logout(req, res, next) {
  try {
    const access = readCookie(req, COOKIE_ACCESS);
    const raw = readCookie(req, COOKIE_REFRESH);

    if (access) {
      try {
        const payload = verifyAccessToken(access);
        const expSec = payload.exp;
        if (payload.jti && expSec) {
          await prisma.jtiAccesoRevocado.upsert({
            where: { jti: payload.jti },
            create: {
              jti: payload.jti,
              expiresAt: new Date(expSec * 1000),
            },
            update: {},
          });
        }
      } catch {
        /* ignorar */
      }
    }

    if (raw) {
      const h = hashRefresh(raw);
      await prisma.sesionRefresco.deleteMany({ where: { tokenHash: h } });
    }

    clearAuthCookies(res);
    clearGoogleCookie(req, res);
    res.cookie(COOKIE_CSRF, generateCsrfValue(), csrfCookieOptions());

    audit(req, 'auth.logout', { userId: req.user?.id ?? null });

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

async function prepare(req, res) {
  ensureCsrfCookie(req, res);
  res.json({ ok: true });
}

async function me(req, res) {
  res.json({ user: publicUser(req.user) });
}

module.exports = {
  callback,
  login,
  register,
  refresh,
  logout,
  prepare,
  me,
  startSession,
  newPersonalData,
};
