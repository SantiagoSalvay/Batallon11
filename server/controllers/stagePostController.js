const prisma = require('../config/prisma');
const { fileToStorageReference } = require('../utils/fileUrl');
const { deleteImagesIfUnused, removeFromGalleries } = require('../utils/imageRefs');
const { isValidStageSlug } = require('../lib/stages');
const { audit } = require('../utils/auditLog');
const {
  postInclude,
  toPostApi,
  toPostApiList,
  setPostImages,
  getPostImageUrls,
} = require('../utils/publicacionApi');

function uploadedPostFiles(req) {
  if (Array.isArray(req.files)) return req.files;
  return req.file ? [req.file] : [];
}

// La misma foto, no una copia: así se borra de la galería junto con la publicación.
async function addToStageGallery(files, caption, stageSlug) {
  await prisma.imagenGaleriaEtapa.createMany({
    data: files.map((file) => ({
      imageUrl: fileToStorageReference(file),
      caption: caption || null,
      order: 0,
      stageSlug,
    })),
  });
}

async function listStagePostsBySlug(req, res, next) {
  try {
    const { slug } = req.params;
    if (!isValidStageSlug(slug)) {
      return res.status(404).json({ message: 'Etapa no encontrada' });
    }

    const posts = await prisma.publicacion.findMany({
      where: { stageSlug: slug, published: true },
      include: postInclude,
      orderBy: { createdAt: 'desc' },
    });
    res.json(toPostApiList(posts));
  } catch (err) {
    next(err);
  }
}

async function listStagePostsByStageSlug(req, res, next) {
  try {
    const stageSlug = req.query.stageSlug;
    if (!stageSlug) return res.status(400).json({ message: 'stageSlug requerido' });
    if (!isValidStageSlug(stageSlug)) {
      return res.status(404).json({ message: 'Etapa no encontrada' });
    }

    const canManage =
      req.user &&
      (['ADMIN', 'EDITOR'].includes(req.user.role) ||
        (req.user.role === 'COORDINATOR' && req.user.stageSlug === stageSlug));

    const posts = await prisma.publicacion.findMany({
      where: canManage ? { stageSlug } : { stageSlug, published: true },
      include: postInclude,
      orderBy: { createdAt: 'desc' },
    });
    res.json(toPostApiList(posts));
  } catch (err) {
    next(err);
  }
}

async function createStagePost(req, res, next) {
  try {
    const { title, content, stageSlug, published = true } = req.body;
    if (!isValidStageSlug(stageSlug)) {
      return res.status(400).json({ message: 'Etapa no valida' });
    }

    const post = await prisma.publicacion.create({
      data: { title, content, stageSlug, published },
    });

    const files = uploadedPostFiles(req);
    if (files.length) {
      await setPostImages(post.id, files.map(fileToStorageReference));
      await addToStageGallery(files, title, stageSlug);
    }

    const withImage = await prisma.publicacion.findUnique({
      where: { id: post.id },
      include: postInclude,
    });

    audit(req, 'stage_post.create', { postId: post.id, stageSlug });
    res.status(201).json(toPostApi(withImage));
  } catch (err) {
    next(err);
  }
}

async function updateStagePost(req, res, next) {
  try {
    const id = Number(req.params.id);
    const current = await prisma.publicacion.findUnique({ where: { id } });
    if (!current || !current.stageSlug) {
      return res.status(404).json({ message: 'Post no encontrado' });
    }

    if (req.user?.role === 'COORDINATOR' && current.stageSlug !== req.user.stageSlug) {
      return res.status(403).json({ message: 'No autorizado para esta etapa' });
    }

    const { title, content, published, stageSlug } = req.body;
    const data = {
      ...(title !== undefined && { title }),
      ...(content !== undefined && { content }),
      ...(stageSlug !== undefined &&
        req.user?.role !== 'COORDINATOR' && { stageSlug }),
      ...(published !== undefined && { published }),
    };
    if (stageSlug !== undefined && !isValidStageSlug(stageSlug)) {
      return res.status(400).json({ message: 'Etapa no valida' });
    }

    await prisma.publicacion.update({ where: { id }, data });

    const files = uploadedPostFiles(req);
    if (files.length) {
      const previousUrls = await setPostImages(id, files.map(fileToStorageReference));
      await prisma.$transaction(removeFromGalleries(previousUrls));
      await deleteImagesIfUnused(previousUrls);
      const effectiveStageSlug = data.stageSlug ?? current.stageSlug;
      await addToStageGallery(files, title ?? current.title, effectiveStageSlug);
    }

    const post = await prisma.publicacion.findUnique({
      where: { id },
      include: postInclude,
    });
    res.json(toPostApi(post));
  } catch (err) {
    next(err);
  }
}

async function deleteStagePost(req, res, next) {
  try {
    const id = Number(req.params.id);
    const current = await prisma.publicacion.findUnique({ where: { id } });
    if (!current || !current.stageSlug) {
      return res.status(404).json({ message: 'Post no encontrado' });
    }
    if (req.user?.role === 'COORDINATOR' && current.stageSlug !== req.user.stageSlug) {
      return res.status(403).json({ message: 'No autorizado para esta etapa' });
    }

    const imageUrls = await getPostImageUrls(id);
    await prisma.$transaction([
      ...removeFromGalleries(imageUrls),
      prisma.publicacion.delete({ where: { id } }),
    ]);
    await deleteImagesIfUnused(imageUrls);
    audit(req, 'stage_post.delete', { postId: id, stageSlug: current.stageSlug });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listStagePostsBySlug,
  listStagePostsByStageSlug,
  createStagePost,
  updateStagePost,
  deleteStagePost,
};