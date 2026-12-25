const { decrypt } = require('./cryptoAtRest');
const { ageOf } = require('./age');

// @db.Date vuelve como medianoche UTC.
const isoDay = (date) => date.toISOString().slice(0, 10);

const ageFrom = (birthDate) => ageOf(isoDay(birthDate));

/** null si no puede ser un id: así un valor raro es un 404 y no un error de la base. */
function parseId(value) {
  return /^\d{1,9}$/.test(value) ? Number(value) : null;
}

/** null si no se puede descifrar: un dato roto no tira abajo la lista entera. */
function readOrNull(row, what, read) {
  try {
    return read();
  } catch {
    // Sin el error: el de JSON.parse puede citar el contenido.
    // eslint-disable-next-line no-console
    console.error(`[${row.id ? `integrante ${row.id}` : `cuenta ${row.userId}`}] no se pudo leer: ${what}`);
    return null;
  }
}

/** Sirve para un integrante o para los datos de una cuenta. */
const readDni = (m) => readOrNull(m, 'dni', () => decrypt(m.dniEncrypted));

const readHealth = (m) =>
  m.fichaSalud && readOrNull(m, 'salud', () => JSON.parse(decrypt(m.fichaSalud.dataEncrypted)));

function emergencyOf(m) {
  if (!m.emergencyName) return null;
  return {
    name: m.emergencyName,
    relationship: m.emergencyRelationship,
    phone: m.emergencyPhone,
  };
}

module.exports = { isoDay, ageFrom, parseId, readDni, readHealth, emergencyOf };
