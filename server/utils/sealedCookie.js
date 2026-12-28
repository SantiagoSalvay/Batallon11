const { readCookie } = require('../config/cookies');
const { encrypt, decrypt } = require('./cryptoAtRest');

/** `options` lleva maxAge: también se guarda adentro, porque el navegador puede no respetarlo. */
function setSealedCookie(res, name, data, options) {
  const value = encrypt(JSON.stringify({ ...data, name, expiresAt: Date.now() + options.maxAge }));
  res.cookie(name, value, options);
}

/** null si la cookie falta, venció, es de otro uso o no la escribió este servidor. */
function readSealedCookie(req, name) {
  const value = readCookie(req, name);
  // decrypt() devuelve tal cual lo que no está cifrado: sin este control se podría inventar una.
  if (!/^[\w-]{16}\.[\w-]{22}\.[\w-]+$/.test(value)) return null;
  try {
    const data = JSON.parse(decrypt(value));
    return data.name === name && data.expiresAt > Date.now() ? data : null;
  } catch {
    return null;
  }
}

module.exports = { setSealedCookie, readSealedCookie };
