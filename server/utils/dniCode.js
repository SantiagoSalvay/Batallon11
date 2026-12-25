const fs = require('fs');
const path = require('path');
const { Worker, parentPort, workerData } = require('worker_threads');
const sharp = require('sharp');
const { ageOf, today } = require('./age');

/*
 * Qué lado trae el código, según los anexos de Renaper:
 * - Tarjeta (Disp. 902/2021 y 214/2023): PDF417 en el frente.
 *   https://www.argentina.gob.ar/normativa/nacional/norma-357258/texto
 * - DNI electrónico con chip (Disp. 1255/2023 y 55/2026): sin PDF417, con un QR en el dorso.
 *   https://www.argentina.gob.ar/normativa/nacional/norma-422841/texto
 * Renaper no publica cómo se ordenan los datos dentro de los códigos. Estos dos órdenes salen de
 * lectores de terceros; del QR no se conoce ninguno, así que puede quedar ILEGIBLE.
 */
const LAYOUTS = [
  // tramite@APELLIDO@NOMBRE@sexo@dni@ejemplar@nacimiento@emision[@cuil]
  { lastName: 1, firstName: 2, dni: 4, birthDate: 6 },
  // Tarjetas más viejas: @dni@ejemplar@1@APELLIDO@NOMBRE@NACIONALIDAD@nacimiento@sexo@...
  { dni: 1, lastName: 4, firstName: 5, birthDate: 7 },
];

const READ_MS = 8_000;
const SCAN_EDGE = 3200;
// [lado mayor, giro, realzar contraste]. El lector ya prueba de a 90°, pero tolera pocos grados de más.
const ATTEMPTS = [
  [2400, 0],
  [SCAN_EDGE, 0],
  [SCAN_EDGE, 0, true],
  ...[-9, 9, -18, 18, -27, 27, -36, 36, 45].map((angle) => [2400, angle]),
];

/** "dd/mm/aaaa" a "aaaa-mm-dd"; null si no es una fecha posible. */
function isoBirthDate(value) {
  const [, day, month, year] = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value) ?? [];
  const iso = `${year}-${month}-${day}`;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso) return null;
  return iso >= '1900-01-01' && iso <= today() ? iso : null;
}

/** null si el texto no tiene los datos de un DNI. El número de trámite se descarta acá mismo. */
function parseDniCode(text) {
  const parts = text.split('@').map((part) => part.trim());
  for (const at of LAYOUTS) {
    // Los menores a 10.000.000 llevan F o M adelante.
    const dni = /^[FM]?\s*(\d{6,8})$/i.exec(parts[at.dni])?.[1];
    const birthDate = isoBirthDate(parts[at.birthDate]);
    const [firstName, lastName] = [parts[at.firstName], parts[at.lastName]];
    if (dni && birthDate && firstName && lastName) return { firstName, lastName, dni, birthDate };
  }
  return null;
}

/** Solo letras sin tilde: "De la Cruz" y "DELACRUZ" son lo mismo. La ñ también queda en n. */
const plainName = (name) =>
  name
    .normalize('NFD')
    .replace(/[^\p{L}]/gu, '')
    .toUpperCase();

// La tarjeta corta nombre y apellido en 35 caracteres; el último puede ser un espacio.
const CUT_AT = 34;
function sameName(read, loaded) {
  const [a, b] = [plainName(read), plainName(loaded)];
  return a === b || (read.length >= CUT_AT && b.startsWith(a));
}

/** Compara lo leído con lo cargado. Devuelve qué difiere, nunca los valores. */
function compareDni(read, account) {
  if (!read) return { autoResult: 'ILEGIBLE', autoDiffs: [] };
  const autoDiffs = [
    !sameName(read.firstName, account.firstName) && 'firstName',
    !sameName(read.lastName, account.lastName) && 'lastName',
    Number(read.dni) !== Number(account.dni) && 'dni',
    read.birthDate !== account.birthDate && 'birthDate',
    ageOf(read.birthDate) < 18 && 'adult',
  ].filter(Boolean);
  return { autoResult: autoDiffs.length ? 'NO_COINCIDE' : 'COINCIDE', autoDiffs };
}

/** Imagen en grises sin comprimir (PGM), que el lector abre directo. */
async function scanImage(base, [edge, angle, contrast]) {
  let image = sharp(base.data, { raw: base.info }).resize({ width: edge, height: edge, fit: 'inside' });
  if (contrast) image = image.normalise();
  if (angle) image = sharp(await image.png({ compressionLevel: 0 }).toBuffer()).rotate(angle, { background: '#fff' });
  const { data, info } = await image
    .toColourspace('b-w')
    .extractChannel(0)
    .raw()
    .toBuffer({ resolveWithObject: true });
  return Buffer.concat([Buffer.from(`P5\n${info.width} ${info.height}\n255\n`), data]);
}

/**
 * Lee el código de la foto original; null si no se pudo. El lector corre en otro hilo: así no
 * frena al servidor, se puede cortar por tiempo y su memoria se libera al terminar.
 */
async function readDniCode(photo) {
  const deadline = Date.now() + READ_MS;
  const base = await sharp(photo, { failOn: 'error' })
    .rotate()
    .resize({ width: SCAN_EDGE, height: SCAN_EDGE, fit: 'inside', withoutEnlargement: true })
    .flatten({ background: '#fff' })
    .toColourspace('b-w')
    .extractChannel(0)
    .raw()
    .toBuffer({ resolveWithObject: true });

  const worker = new Worker(__filename, { workerData: { isDniReader: true } });
  // Un error del lector vale como "no se pudo leer"; nunca se escribe, por si trae el contenido.
  let settle;
  const finish = () => settle?.(null);
  // node --watch manda mensajes propios por el mismo canal.
  worker.on('message', (message) => message.texts && settle?.(message.texts));
  worker.on('error', finish);
  worker.on('exit', finish);
  let isAlive = true;
  worker.on('exit', () => (isAlive = false));
  const timer = setTimeout(() => worker.terminate(), Math.max(0, deadline - Date.now()));
  try {
    for (const attempt of ATTEMPTS) {
      if (!isAlive || Date.now() >= deadline) break;
      const image = await scanImage(base, attempt);
      if (!isAlive) break;
      const texts = await new Promise((resolve) => {
        settle = resolve;
        worker.postMessage(image);
      });
      for (const text of texts ?? []) {
        const read = parseDniCode(text);
        if (read) return read;
      }
    }
    return null;
  } finally {
    clearTimeout(timer);
    await worker.terminate();
  }
}

if (workerData?.isDniReader) {
  const { prepareZXingModule, readBarcodes } = require('zxing-wasm/reader');
  // Sin esto, la biblioteca baja el .wasm de internet. Con path.join, Amplify lo incluye en el paquete.
  const wasmBinary = fs.readFileSync(
    path.join(__dirname, '../node_modules/zxing-wasm/dist/reader/zxing_reader.wasm')
  );
  prepareZXingModule({ overrides: { wasmBinary } });
  parentPort.on('message', async (image) => {
    const codes = await readBarcodes(image, { formats: ['PDF417', 'QRCode'], maxNumberOfSymbols: 4 });
    parentPort.postMessage({ texts: codes.map((code) => code.text) });
  });
}

module.exports = { parseDniCode, compareDni, readDniCode };
