const legal = require('../../shared/legal.json');

/** LEGAL_DATOS_DE_PRUEBA abre el registro solo en la compu de quien prueba: en producción no hace nada. */
function isRegistrationOpen() {
  if (legal.registroAbierto === true) return true;
  return process.env.LEGAL_DATOS_DE_PRUEBA === '1' && process.env.NODE_ENV !== 'production';
}

module.exports = { isRegistrationOpen };
