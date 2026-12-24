/** Hojas de una etapa (null = "Sin etapa") y el resumen. */
const stageKeys = (slug) =>
  slug ? [`${slug}:chicos`, `${slug}:inscripciones`, 'resumen'] : ['sin-etapa', 'resumen'];

const attendanceKeys = (slug, year) => [`${slug}:asistencia:${year}`, 'resumen'];

/** Marca hojas como pendientes, dentro de la transacción del cambio. */
async function markSheets(_tx, _keys) {}

/** Escribe lo pendiente. Se espera antes de responder: nunca lanza y tiene un tiempo máximo. */
async function flushSheets() {}

module.exports = { stageKeys, attendanceKeys, markSheets, flushSheets };
