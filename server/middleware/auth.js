const { verifyAccessToken } = require('../utils/tokens');
const prisma = require('../config/prisma');
const { COOKIE_ACCESS, readCookie } = require('../config/cookies');
const { isPublicId } = require('../utils/publicId');

function readAccessToken(req) {
  const fromCookie = readCookie(req, COOKIE_ACCESS);
  if (fromCookie) return fromCookie;
  if (process.env.ALLOW_BEARER_FALLBACK === 'true') {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');
    if (scheme === 'Bearer' && token) return token;
  }
  return null;
}

async function authRequired(req, res, next) {
  try {
    const token = readAccessToken(req);
    if (!token) {
      return res.status(401).json({ message: 'Sesión requerida' });
    }

    const payload = verifyAccessToken(token);
    // Una sesión de la versión anterior trae el número interno: el navegador la renueva solo.
    if (!isPublicId(payload.sub)) {
      return res.status(401).json({ message: 'Sesión vencida' });
    }

    const revoked = await prisma.jtiAccesoRevocado.findUnique({
      where: { jti: payload.jti },
    });
    if (revoked) {
      return res.status(401).json({ message: 'Sesión revocada' });
    }

    const user = await prisma.usuario.findUnique({
      where: { publicId: payload.sub },
      select: { id: true, publicId: true, email: true, role: true, name: true, stageSlug: true, tokenVersion: true },
    });

    if (!user) {
      return res.status(401).json({ message: 'Usuario no encontrado' });
    }
    if (user.tokenVersion !== payload.tv) {
      return res.status(401).json({ message: 'Credenciales obsoletas' });
    }

    const { tokenVersion: _tv, ...sessionUser } = user;
    req.user = sessionUser;
    next();
  } catch (err) {
    next(err);
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'No autorizado' });
    }
    next();
  };
}

function requireStageScope(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ message: 'No autenticado' });
  }
  if (['ADMIN', 'EDITOR'].includes(req.user.role)) return next();
  if (req.user.role !== 'COORDINATOR') {
    return res.status(403).json({ message: 'No autorizado' });
  }

  if (!req.user.stageSlug) {
    return res.status(403).json({ message: 'Coordinador sin etapa asignada' });
  }

  const provided =
    req.body?.stageSlug ?? req.query?.stageSlug ?? req.params?.stageSlug;
  if (provided !== undefined && provided !== null && provided !== '') {
    if (provided !== req.user.stageSlug) {
      return res.status(403).json({ message: 'No autorizado para esta etapa' });
    }
  } else if (req.body && typeof req.body === 'object') {
    req.body.stageSlug = req.user.stageSlug;
  }
  next();
}

module.exports = { authRequired, requireRole, requireStageScope, readAccessToken };
