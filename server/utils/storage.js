const {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} = require('@aws-sdk/client-s3');

// Amplify define BUCKET_NAME y BUCKET_REGION al conectar la integración de S3 y
// las credenciales salen del rol IAM del entorno: no hay claves que guardar.
function isStorageConfigured() {
  return Boolean(process.env.BUCKET_NAME);
}

let s3Client;

function getS3Client() {
  s3Client ??= new S3Client({ region: process.env.BUCKET_REGION });
  return s3Client;
}

// Carpeta principal según el tipo de contenido.
const KIND_FOLDER = {
  publicaciones: 'Publicaciones',
  galerias: 'Galerias',
};

// Subcarpeta por etapa dentro de cada carpeta principal.
const STAGE_FOLDER = {
  'horneros-pichones': 'HyP',
  'caminantes-chispistas': 'Cyc',
  'pioneros-fuegos': 'PyF',
  rastreadores: 'RyH',
  baqueanos: 'ByA',
  soles: 'Sol',
};

// Contenido sin etapa (home / general) va a esta subcarpeta.
const DEFAULT_STAGE_FOLDER = 'Home';

// Solo las keys que genera buildStorageKey: /media no puede leer otra cosa del bucket.
const STORAGE_KEY = /^(Publicaciones|Galerias)\/[A-Za-z]+\/[a-f0-9]{32}\.webp$/;

/**
 * Arma la key del objeto en el bucket según tipo (publicaciones/galerias),
 * etapa y nombre de archivo. Ej: "Publicaciones/HyP/abc123.webp".
 */
function buildStorageKey({ kind, stageSlug, filename }) {
  const top = KIND_FOLDER[kind] || KIND_FOLDER.publicaciones;
  return `${top}/${STAGE_FOLDER[stageSlug] || DEFAULT_STAGE_FOLDER}/${filename}`;
}

function isStorageKey(value) {
  return typeof value === 'string' && STORAGE_KEY.test(value);
}

/** El bucket es privado: las imágenes se sirven por /media en el mismo origen. */
function resolveStorageUrl(pathOrKey) {
  return isStorageKey(pathOrKey) ? `/media/${pathOrKey}` : (pathOrKey ?? null);
}

async function uploadBuffer(key, buffer, contentType = 'image/webp') {
  await getS3Client().send(
    new PutObjectCommand({
      Bucket: process.env.BUCKET_NAME,
      Key: key,
      Body: buffer,
      ContentType: contentType,
    })
  );
  return key;
}

async function deleteStorageObject(key) {
  if (!isStorageConfigured() || !isStorageKey(key)) return;
  try {
    await getS3Client().send(
      new DeleteObjectCommand({ Bucket: process.env.BUCKET_NAME, Key: key })
    );
  } catch (err) {
    // La fila ya se borró: un objeto huérfano no debe hacer fallar el pedido.
    // eslint-disable-next-line no-console
    console.error('[storage] no se pudo borrar', key, err.name);
  }
}

async function serveMedia(req, res, next) {
  const key = req.params.key.join('/');
  if (!isStorageConfigured() || !isStorageKey(key)) return res.status(404).end();
  try {
    const object = await getS3Client().send(
      new GetObjectCommand({ Bucket: process.env.BUCKET_NAME, Key: key })
    );
    // Una hora y no más: una foto borrada (de un chico, por ejemplo) tiene que dejar de verse.
    res.set({
      'Content-Type': 'image/webp',
      'Content-Length': String(object.ContentLength),
      'Cache-Control': 'public, max-age=3600',
    });
    object.Body.on('error', next).pipe(res);
  } catch (err) {
    if (err.name === 'NoSuchKey') return res.status(404).end();
    next(err);
  }
}

module.exports = {
  isStorageConfigured,
  isStorageKey,
  resolveStorageUrl,
  uploadBuffer,
  deleteStorageObject,
  buildStorageKey,
  serveMedia,
};
