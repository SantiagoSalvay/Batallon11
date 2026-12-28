const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** El único identificador que entra y sale de la API. El número interno nunca sirve para buscar. */
const isPublicId = (value) => typeof value === 'string' && UUID.test(value);

/**
 * Para `router.param('id', publicIdParam('Evento no encontrado'))`: un número viejo o un texto
 * cualquiera es un 404, sin llegar a la base.
 */
const publicIdParam = (message) => (_req, res, next, value) => {
  if (isPublicId(value)) return next();
  return res.status(404).json({ message });
};

module.exports = { isPublicId, publicIdParam };
