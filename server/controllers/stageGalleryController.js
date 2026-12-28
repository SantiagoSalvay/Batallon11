const prisma = require('../config/prisma');
const { fileToStorageReference } = require('../utils/fileUrl');
const { toImageApi } = require('../utils/publicacionApi');
const { deleteImageIfUnused, notFromDrafts } = require('../utils/imageRefs');
const { isValidStageSlug } = require('../lib/stages');
const { audit } = require('../utils/auditLog');
const { dailySeed, dailyShuffle } = require('../utils/dailyShuffle');

/** La foto pedida; para un coordinador, la de otra etapa no existe. */
const findImage = (req) =>
  prisma.imagenGaleriaEtapa.findFirst({
    where: {
      publicId: req.params.id,
      ...(req.user.role === 'COORDINATOR' && { stageSlug: req.user.stageSlug }),
    },
  });

function parseLimit(value, fallback = 12, max = 48) {
  const limit = Number(value);
  if (!Number.isFinite(limit) || limit <= 0) return fallback;
  return Math.min(Math.trunc(limit), max);
}

async function listMixedImages(req, res, next) {
  try {
    const limit = parseLimit(req.query.limit);
    const seed = dailySeed();
    const images = await prisma.imagenGaleriaEtapa.findMany({
      where: await notFromDrafts(),
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    const mixed = dailyShuffle(images, {
      seed,
      identity: (img) => `${img.stageSlug}:${img.id}:${img.imageUrl}`,
    }).slice(0, limit);

    res.json(mixed.map(toImageApi));
  } catch (err) {
    next(err);
  }
}

async function listImagesBySlug(req, res, next) {
  try {
    const { slug } = req.params;
    if (!isValidStageSlug(slug)) {
      return res.status(404).json({ message: 'Etapa no encontrada' });
    }

    const images = await prisma.imagenGaleriaEtapa.findMany({
      where: { stageSlug: slug, ...(await notFromDrafts()) },
      orderBy: [{ order: 'asc' }, { createdAt: 'desc' }],
    });
    res.json(images.map(toImageApi));
  } catch (err) {
    next(err);
  }
}

async function listImagesByStageSlug(req, res, next) {
  try {
    const stageSlug = req.query.stageSlug;
    if (!stageSlug) return res.status(400).json({ message: 'stageSlug requerido' });
    if (!isValidStageSlug(stageSlug)) {
      return res.status(404).json({ message: 'Etapa no encontrada' });
    }

    const images = await prisma.imagenGaleriaEtapa.findMany({
      where: { stageSlug, ...(await notFromDrafts()) },
      orderBy: [{ order: 'asc' }, { createdAt: 'desc' }],
    });
    res.json(images.map(toImageApi));
  } catch (err) {
    next(err);
  }
}

async function createImage(req, res, next) {
  try {
    if (!req.file) return res.status(400).json({ message: 'imagen requerida' });
    const { caption, order, stageSlug } = req.body;
    if (!stageSlug) return res.status(400).json({ message: 'stageSlug requerido' });
    if (!isValidStageSlug(stageSlug)) {
      return res.status(400).json({ message: 'Etapa no válida' });
    }

    const image = await prisma.imagenGaleriaEtapa.create({
      data: {
        imageUrl: fileToStorageReference(req.file),
        caption: caption || null,
        order: order !== undefined ? Number(order) : 0,
        stageSlug,
      },
    });
    res.status(201).json(toImageApi(image));
  } catch (err) {
    next(err);
  }
}

async function updateImage(req, res, next) {
  try {
    const current = await findImage(req);
    if (!current) return res.status(404).json({ message: 'Imagen no encontrada' });

    const { caption, order, stageSlug } = req.body;
    const data = {
      ...(caption !== undefined && { caption }),
      ...(order !== undefined && { order: Number(order) }),
      ...(stageSlug !== undefined &&
        req.user?.role !== 'COORDINATOR' && { stageSlug }),
    };
    if (stageSlug !== undefined && !isValidStageSlug(stageSlug)) {
      return res.status(400).json({ message: 'Etapa no válida' });
    }
    if (req.file) {
      data.imageUrl = fileToStorageReference(req.file);
    }
    const image = await prisma.imagenGaleriaEtapa.update({ where: { id: current.id }, data });
    if (req.file && data.imageUrl !== current.imageUrl) {
      await deleteImageIfUnused(current.imageUrl);
    }
    res.json(toImageApi(image));
  } catch (err) {
    next(err);
  }
}

async function deleteImage(req, res, next) {
  try {
    const current = await findImage(req);
    if (!current) return res.status(404).json({ message: 'Imagen no encontrada' });
    await prisma.imagenGaleriaEtapa.delete({ where: { id: current.id } });
    await deleteImageIfUnused(current.imageUrl);
    audit(req, 'stage_gallery.delete', { imageId: current.id, stageSlug: current.stageSlug });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listMixedImages,
  listImagesBySlug,
  listImagesByStageSlug,
  createImage,
  updateImage,
  deleteImage,
};
