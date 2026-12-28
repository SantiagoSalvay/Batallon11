const prisma = require('../config/prisma');
const { fileToStorageReference } = require('../utils/fileUrl');
const { toImageApi } = require('../utils/publicacionApi');
const { deleteImageIfUnused, notFromDrafts } = require('../utils/imageRefs');
const { audit } = require('../utils/auditLog');

const findImage = ({ params }) =>
  prisma.imagenGaleria.findUnique({ where: { publicId: params.id } });

async function listImages(_req, res, next) {
  try {
    const images = await prisma.imagenGaleria.findMany({
      where: await notFromDrafts(),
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
    const { caption, order } = req.body;
    const image = await prisma.imagenGaleria.create({
      data: {
        imageUrl: fileToStorageReference(req.file),
        caption: caption || null,
        order: order !== undefined ? Number(order) : 0,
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

    const { caption, order } = req.body;
    const data = {
      ...(caption !== undefined && { caption }),
      ...(order !== undefined && { order: Number(order) }),
    };
    if (req.file) {
      data.imageUrl = fileToStorageReference(req.file);
    }
    const image = await prisma.imagenGaleria.update({ where: { id: current.id }, data });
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
    await prisma.imagenGaleria.delete({ where: { id: current.id } });
    await deleteImageIfUnused(current.imageUrl);
    audit(req, 'gallery.delete', { imageId: current.id });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

module.exports = { findImage, listImages, createImage, updateImage, deleteImage };
