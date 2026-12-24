const crypto = require('crypto');

/** Huella del DNI para encontrar repetidos sin descifrar. Nunca sale en una respuesta. */
function dniHash(dni) {
  return crypto
    .createHmac('sha256', process.env.TOTP_ENCRYPTION_KEY)
    .update(`dni:${dni}`)
    .digest('hex');
}

module.exports = { dniHash };
