/**
 * Va antes de processUploadedImages: si lo que se edita no existe o es de otra etapa, la foto no
 * llega a guardarse. El controlador vuelve a buscar, por si cambió mientras se procesaba.
 */
const requireExisting = (find, message) => async (req, res, next) => {
  if (await find(req)) return next();
  return res.status(404).json({ message });
};

module.exports = { requireExisting };
