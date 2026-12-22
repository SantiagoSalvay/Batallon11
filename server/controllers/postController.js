const prisma = require('../config/prisma');
const { fileToStorageReference } = require('../utils/fileUrl');
const { deleteImagesIfUnused } = require('../utils/imageRefs');
const { audit } = require('../utils/auditLog');
const {
  postInclude,
  toPostApi,
  toPostApiList,
  setPostImages,
  getPostImageUrls,
} = require('../utils/publicacionApi');

// El sitio muestra juntas las publicaciones generales y las de las etapas.
const sitePostWhere = { published: true };

function uploadedPostFiles(req) {
  if (Array.isArray(req.files)) return req.files;
  return req.file ? [req.file] : [];
}

async function mirrorImageToHomeGallery(file, caption) {
  if (!file?.galleryFile) return;
  await prisma.imagenGaleria.create({
    data: {
      imageUrl: fileToStorageReference(file.galleryFile),
      caption: caption || null,
      order: 0,
    },
  });
}

async function mirrorImagesToHomeGallery(files, caption) {
  await Promise.all(files.map((file) => mirrorImageToHomeGallery(file, caption)));
}

async function deleteImageUrls(urls) {
  await deleteImagesIfUnused(urls);
}

async function listPosts(req, res, next) {
  try {
    const take = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
    const skip = Math.max(Number(req.query.offset) || 0, 0);
    // Lista del panel: sólo las generales, con borradores.
    const withDrafts = req.query.drafts === '1';
    if (withDrafts) {
      // Depende de quién pide: nunca al CDN.
      res.set('Cache-Control', 'no-store');
      // 401 y no la lista pública: así el panel renueva la sesión vencida.
      if (!req.user) return res.status(401).json({ message: 'No autenticado' });
      if (!['ADMIN', 'EDITOR'].includes(req.user.role)) {
        return res.status(403).json({ message: 'No autorizado' });
      }
    }
    const posts = await prisma.publicacion.findMany({
      where: withDrafts ? { stageSlug: null } : sitePostWhere,
      include: postInclude,
      orderBy: { createdAt: 'desc' },
      take,
      skip,
    });
    res.json(toPostApiList(posts));
  } catch (err) {
    next(err);
  }
}

async function getPost(req, res, next) {
  try {
    const post = await prisma.publicacion.findUnique({
      where: { id: Number(req.params.id) },
      include: postInclude,
    });
    if (!post) return res.status(404).json({ message: 'Post no encontrado' });
    if (!post.published) {
      const can = req.user && ['ADMIN', 'EDITOR'].includes(req.user.role);
      if (!can) return res.status(404).json({ message: 'Post no encontrado' });
    }
    res.json(toPostApi(post));
  } catch (err) {
    next(err);
  }
}

async function createPost(req, res, next) {
  try {
    const { title, content, published = true } = req.body;
    const post = await prisma.publicacion.create({
      data: { title, content, published, stageSlug: null },
      include: postInclude,
    });

    const files = uploadedPostFiles(req);
    if (files.length) {
      await setPostImages(post.id, files.map(fileToStorageReference));
      await mirrorImagesToHomeGallery(files, title);
    }

    const withImage = await prisma.publicacion.findUnique({
      where: { id: post.id },
      include: postInclude,
    });

    audit(req, 'post.create', { postId: post.id });
    res.status(201).json(toPostApi(withImage));
  } catch (err) {
    next(err);
  }
}

async function updatePost(req, res, next) {
  try {
    const id = Number(req.params.id);
    const current = await prisma.publicacion.findUnique({ where: { id } });
    if (!current) return res.status(404).json({ message: 'Post no encontrado' });

    const { title, content, published } = req.body;
    const data = {
      ...(title !== undefined && { title }),
      ...(content !== undefined && { content }),
      ...(published !== undefined && { published }),
    };

    await prisma.publicacion.update({ where: { id }, data });

    const files = uploadedPostFiles(req);
    if (files.length) {
      const previousUrls = await setPostImages(id, files.map(fileToStorageReference));
      await deleteImageUrls(previousUrls);
      await mirrorImagesToHomeGallery(files, title ?? current.title);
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

async function deletePost(req, res, next) {
  try {
    const id = Number(req.params.id);
    const current = await prisma.publicacion.findUnique({ where: { id } });
    if (!current) return res.status(404).json({ message: 'Post no encontrado' });

    const imageUrls = await getPostImageUrls(id);
    await prisma.publicacion.delete({ where: { id } });
    await deleteImageUrls(imageUrls);
    audit(req, 'post.delete', { postId: id });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

module.exports = { listPosts, getPost, createPost, updatePost, deletePost };