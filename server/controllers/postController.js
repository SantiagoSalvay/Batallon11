const prisma = require('../config/prisma');
const { fileToStorageReference } = require('../utils/fileUrl');
const { deleteImagesIfUnused, removeFromGalleries } = require('../utils/imageRefs');
const { audit } = require('../utils/auditLog');
const { queryInt } = require('../utils/queryInt');
const {
  postInclude,
  toPostApi,
  toPostApiList,
  setPostImages,
  getPostImageUrls,
} = require('../utils/publicacionApi');

// El sitio muestra juntas las publicaciones generales y las de las etapas.
const sitePostWhere = { published: true };

const findPost = ({ params }) =>
  prisma.publicacion.findUnique({ where: { publicId: params.id } });

function uploadedPostFiles(req) {
  if (Array.isArray(req.files)) return req.files;
  return req.file ? [req.file] : [];
}

// La misma foto, no una copia: así se borra de la galería junto con la publicación.
async function addToHomeGallery(files, caption) {
  await prisma.imagenGaleria.createMany({
    data: files.map((file) => ({
      imageUrl: fileToStorageReference(file),
      caption: caption || null,
      order: 0,
    })),
  });
}

async function listPosts(req, res, next) {
  try {
    const take = queryInt(req.query.limit, { fallback: 20, min: 1, max: 100 });
    const skip = queryInt(req.query.offset, { fallback: 0, min: 0, max: 100_000 });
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
      where: { publicId: req.params.id },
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
      await addToHomeGallery(files, title);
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
    const current = await findPost(req);
    if (!current) return res.status(404).json({ message: 'Post no encontrado' });
    const { id } = current;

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
      await prisma.$transaction(removeFromGalleries(previousUrls));
      await deleteImagesIfUnused(previousUrls);
      await addToHomeGallery(files, title ?? current.title);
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
    const current = await findPost(req);
    if (!current) return res.status(404).json({ message: 'Post no encontrado' });
    const { id } = current;

    const imageUrls = await getPostImageUrls(id);
    await prisma.$transaction([
      ...removeFromGalleries(imageUrls),
      prisma.publicacion.delete({ where: { id } }),
    ]);
    await deleteImagesIfUnused(imageUrls);
    audit(req, 'post.delete', { postId: id });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

module.exports = { findPost, listPosts, getPost, createPost, updatePost, deletePost };