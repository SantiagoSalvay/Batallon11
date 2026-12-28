const isProd = process.env.NODE_ENV === 'production';

/**
 * El mensaje de Prisma y el del parser JSON (y su `body`) pueden traer lo que mandó
 * la persona. De esos errores se registra solo el tipo, el código y dónde pasó.
 */
function loggable(err) {
  const isParserError = err.body !== undefined;
  if (!isParserError && !/^(PrismaClient(Known|Unknown|Validation)|DriverAdapter)/.test(err.name)) return err;
  const frames = (err.stack || '').split('\n').filter((l) => /^\s+at .*:\d+:\d+\)?$/.test(l));
  return [`${err.name} ${err.code || err.type || ''}`, ...frames].join('\n');
}

function errorHandler(err, req, res, _next) {
  const requestId = req.correlationId;

  // eslint-disable-next-line no-console
  console.error('[error]', requestId || '-', loggable(err));

  res.set('Cache-Control', 'no-store');

  if (err.code === 'P2002') {
    return res.status(409).json({
      message: 'Conflicto: el recurso ya existe.',
      requestId,
    });
  }
  if (err.code === 'P2025') {
    return res.status(404).json({ message: 'Recurso no encontrado.', requestId });
  }
  // P2028: transacción que no consiguió conexión a tiempo; no se guardó nada.
  if (err.code === 'P2024' || err.code === 'P2028') {
    return res.status(503).json({
      message: 'Base de datos ocupada. Reintentá en unos segundos.',
      requestId,
    });
  }
  // P2039: falla de la base sin código propio. No es culpa de lo que mandó la persona.
  if (err.code?.startsWith?.('P2') && err.code !== 'P2039') {
    return res.status(400).json({ message: 'Error en los datos enviados.', requestId });
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'El cuerpo no es JSON válido.', requestId });
  }

  if (err.name === 'MulterError') {
    const msg =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'El archivo supera el tamaño permitido.'
        : 'Error al procesar el archivo.';
    return res.status(400).json({ message: msg, requestId });
  }

  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    return res.status(401).json({ message: 'Token inválido o expirado.', requestId });
  }

  if (err.message === 'REUSE_DETECTED') {
    return res.status(401).json({
      message: 'Sesión inválida. Iniciá sesión nuevamente.',
      requestId,
    });
  }

  const status = err.status && Number.isInteger(err.status) ? err.status : 500;
  const message =
    isProd && status >= 500
      ? 'Error interno del servidor'
      : err.message || 'Error interno del servidor';

  const body = { message, requestId };
  if (!isProd && status >= 500 && err.stack) {
    body.stack = err.stack;
  }

  res.status(status).json(body);
}

module.exports = errorHandler;
