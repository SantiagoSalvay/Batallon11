const crypto = require('crypto');
const { sheetConfig, readSheets, batchUpdate } = require('./sheets/google');
const {
  PROTECTION,
  currentYear,
  baseKeys,
  sheetTitle,
  tabColor,
  loadPeople,
  writeRequests,
} = require('./sheets/content');

// Recién al usarlo: si un test carga este archivo antes de poner su base falsa, no abre la real.
const db = () => require('../config/prisma');

const FLUSH_MS = 4_000;
// Lo que se guarda para anotar el resultado en la base sin pasarse del total.
const CLOSING_MS = 400;
const POLL_MS = 200;
// Google recomienda hasta 2 MB por pedido.
const MAX_BATCH_CHARS = 1_500_000;

const attendanceKeys = (slug, year) => [`${slug}:asistencia:${year}`, 'resumen'];

/** Hojas de una etapa (null = "Sin etapa") y el resumen. La de asistencia se pide aparte. */
const stageKeys = (slug) =>
  slug ? [`${slug}:chicos`, `${slug}:inscripciones`, 'resumen'] : ['sin-etapa', 'resumen'];

/**
 * Asistencia de años anteriores donde figuran estas personas. Se pide antes de tocar sus
 * marcas: después ya no hay cómo saberlo.
 */
async function pastAttendanceKeys(tx, personIds) {
  if (!sheetConfig()) return [];
  const marks = await tx.asistencia.findMany({
    where: { integranteId: { in: personIds }, date: { lt: new Date(`${currentYear()}-01-01`) } },
    select: { date: true, lista: { select: { stageSlug: true } } },
  });
  return [
    ...new Set(marks.map((m) => `${m.lista.stageSlug}:asistencia:${m.date.getUTCFullYear()}`)),
  ];
}

/** Marca hojas como pendientes, dentro de la transacción del cambio. */
async function markSheets(tx, keys) {
  if (!sheetConfig() || keys.length === 0) return;
  // Una sola sentencia y siempre en el mismo orden: dos cambios a la vez no se traban.
  const sorted = [...new Set(keys)].sort();
  await tx.$executeRaw`
    INSERT INTO "hojas_planilla" ("clave")
    SELECT "k" FROM unnest(${sorted}::text[]) WITH ORDINALITY AS t("k", "n") ORDER BY "n"
    ON CONFLICT ("clave") DO UPDATE
    SET "versionPendiente" = "hojas_planilla"."versionPendiente" + 1`;
}

const isPending = (row) => row.dirtyVersion > row.syncedVersion;

/** Las hojas fijas se crean pendientes: así se llenan al conectar y al empezar el año. */
async function sheetRows() {
  await db().hojaPlanilla.createMany({
    data: baseKeys().map((key) => ({ key })),
    skipDuplicates: true,
  });
  return db().hojaPlanilla.findMany();
}

const countPending = async () => (await sheetRows()).filter(isPending).length;

/** Un nombre que no use otra hoja de la planilla. Google no distingue mayúsculas. */
function freeTitle(title, taken) {
  const options = [title, `${title} (sitio)`];
  for (let n = 2; options.every((t) => taken.has(t.toLowerCase())); n += 1) {
    options.push(`${title} (sitio ${n})`);
  }
  return options.find((t) => !taken.has(t.toLowerCase()));
}

const protect = (sheetId) => ({
  addProtectedRange: {
    protectedRange: { range: { sheetId }, warningOnly: true, description: PROTECTION },
  },
});

/** Crea las hojas que faltan y corrige los nombres. Devuelve la protección de cada una. */
async function prepareSheets(config, rows, sheets, deadline) {
  const byId = new Map(sheets.map((s) => [s.properties.sheetId, s]));
  const taken = new Set(sheets.map((s) => s.properties.title.toLowerCase()));
  const positions = sheets.map((s) => s.properties.sheetId);
  const requests = [];
  const locks = new Map();

  // Primero las de otros años: liberan el nombre que usa la hoja nueva.
  const base = baseKeys();
  const past = rows.filter((r) => !base.includes(r.key));
  const current = base.map((key) => rows.find((r) => r.key === key));
  let previous = null;
  for (const { key, sheetId } of [...past, ...current]) {
    const sheet = byId.get(sheetId);
    if (sheet) taken.delete(sheet.properties.title.toLowerCase());
    const title = freeTitle(sheetTitle(key), taken);
    taken.add(title.toLowerCase());

    if (!sheet) {
      const at = positions.indexOf(previous);
      const index = at === -1 ? positions.length : at + 1;
      positions.splice(index, 0, sheetId);
      requests.push({ addSheet: { properties: { sheetId, title, index, ...tabColor(key) } } });
    } else if (sheet.properties.title !== title) {
      requests.push({
        updateSheetProperties: { properties: { sheetId, title }, fields: 'title' },
      });
    }
    if (base.includes(key)) previous = sheetId;

    const own = (sheet?.protectedRanges ?? []).filter((p) => p.description === PROTECTION);
    if (own.length) locks.set(sheetId, own.map((p) => p.protectedRangeId));
    else requests.push(protect(sheetId));
  }

  if (requests.length) {
    const replies = await batchUpdate(config, requests, deadline);
    requests.forEach((r, i) => {
      if (!r.addProtectedRange) return;
      const { protectedRangeId } = replies[i].addProtectedRange.protectedRange;
      locks.set(r.addProtectedRange.protectedRange.range.sheetId, [protectedRangeId]);
    });
  }
  return locks;
}

/** Si Google rechaza un grupo, lo parte: una hoja con problemas no frena a las demás. */
async function writeSheets(config, group, deadline) {
  try {
    await batchUpdate(config, group.flatMap((s) => s.requests), deadline);
  } catch (err) {
    if (err.status !== 400 || group.length === 1) throw err;
    const half = Math.ceil(group.length / 2);
    const results = [];
    for (const part of [group.slice(0, half), group.slice(half)]) {
      results.push(await writeSheets(config, part, deadline).catch((e) => e));
    }
    const failed = results.find((r) => r instanceof Error);
    if (failed) throw failed;
    return;
  }
  for (const { key, version } of group) {
    await db().hojaPlanilla.updateMany({
      where: { key, syncedVersion: { lt: version } },
      data: { syncedVersion: version, syncedAt: new Date() },
    });
  }
}

function groupBySize(sheets) {
  const groups = [];
  let size = Infinity;
  for (const sheet of sheets) {
    const length = JSON.stringify(sheet.requests).length;
    if (size + length > MAX_BATCH_CHARS) {
      groups.push([]);
      size = 0;
    }
    groups.at(-1).push(sheet);
    size += length;
  }
  return groups;
}

/**
 * El orden evita que gane un dato viejo: protección, versión y recién después los datos.
 * Cada escritura borra la protección que leyó y pone otra. Si un pedido cortado por tiempo
 * llega tarde a Google, su protección ya no existe y Google lo rechaza entero.
 */
async function syncPending(config, deadline) {
  const sheets = await readSheets(config, deadline);
  const existing = new Set(sheets.map((s) => s.properties.sheetId));
  for (const row of await sheetRows()) {
    const { key } = row;
    if (row.sheetId === null) {
      // Se anota antes de crearla: si se corta, el próximo intento usa la misma.
      const sheetId = crypto.randomInt(1, 2 ** 31 - 1);
      await db().hojaPlanilla.updateMany({ where: { key, sheetId: null }, data: { sheetId } });
    } else if (!existing.has(row.sheetId) && !isPending(row)) {
      // La borraron a mano: se crea de nuevo y hay que llenarla.
      await db().hojaPlanilla.updateMany({
        where: { key },
        data: { dirtyVersion: { increment: 1 } },
      });
    }
  }
  const rows = await db().hojaPlanilla.findMany({ orderBy: { key: 'asc' } });
  const locks = await prepareSheets(config, rows, sheets, deadline);

  const order = baseKeys();
  const rank = ({ key }) => (order.includes(key) ? order.indexOf(key) : order.length);
  const pending = rows.filter(isPending).sort((a, b) => rank(a) - rank(b));
  const years = pending.map((r) => r.key.split(':')[2]).filter(Boolean);
  const people = await loadPeople(db(), [...new Set([currentYear(), ...years])]);

  const writes = pending.map(({ key, sheetId, dirtyVersion }) => ({
    key,
    version: dirtyVersion,
    requests: [
      ...locks.get(sheetId).map((protectedRangeId) => ({
        deleteProtectedRange: { protectedRangeId },
      })),
      ...writeRequests(key, sheetId, people),
      protect(sheetId),
    ],
  }));
  let failure = null;
  for (const group of groupBySize(writes)) {
    await writeSheets(config, group, deadline).catch((err) => {
      failure ??= err;
    });
  }
  if (failure) throw failure;
}

/** true cuando le toca escribir; false si otro no terminó a tiempo o si ya no queda nada. */
async function takeTurn(token, deadline) {
  await db().estadoPlanilla.createMany({ data: [{ id: 1 }], skipDuplicates: true });
  while (Date.now() < deadline && (await countPending()) > 0) {
    const now = new Date();
    const { count } = await db().estadoPlanilla.updateMany({
      where: { id: 1, OR: [{ lockUntil: null }, { lockUntil: { lt: now } }] },
      data: { lockToken: token, lockUntil: new Date(deadline + CLOSING_MS) },
    });
    if (count > 0) return true;
    await new Promise((r) => setTimeout(r, POLL_MS));
  }
  return false;
}

async function run(config, deadline) {
  const token = crypto.randomUUID();
  if (!(await takeTurn(token, deadline))) return;
  let result = {};
  try {
    // Lo que se marcó mientras escribía sale en otra vuelta.
    while ((await countPending()) > 0) {
      await syncPending(config, deadline);
      result = { lastSyncAt: new Date(), lastErrorAt: null };
    }
  } catch (err) {
    result.lastErrorAt = new Date();
    // eslint-disable-next-line no-console
    console.error('[planilla] quedó pendiente:', err.name, err.status ?? err.code ?? '');
  } finally {
    await db().estadoPlanilla.updateMany({
      where: { id: 1, lockToken: token },
      data: { ...result, lockToken: null, lockUntil: null },
    });
  }
}

/** Escribe lo pendiente. Se espera antes de responder: nunca lanza y tiene un tiempo máximo. */
async function flushSheets(maxMs = FLUSH_MS) {
  const config = sheetConfig();
  if (!config) return;
  let timer;
  const limit = new Promise((resolve) => {
    timer = setTimeout(resolve, maxMs);
  });
  const work = run(config, Date.now() + maxMs - CLOSING_MS).catch((err) => {
    // eslint-disable-next-line no-console
    console.error('[planilla] no se pudo actualizar:', err.code ?? err.name);
  });
  await Promise.race([work, limit]);
  clearTimeout(timer);
}

async function sheetStatus() {
  const config = sheetConfig();
  if (!config) {
    return { connected: false, url: null, lastSyncAt: null, pending: 0, lastErrorAt: null };
  }
  const state = await db().estadoPlanilla.findUnique({ where: { id: 1 } });
  return {
    connected: true,
    url: `https://docs.google.com/spreadsheets/d/${encodeURIComponent(config.id)}/edit`,
    lastSyncAt: state?.lastSyncAt ?? null,
    pending: await countPending(),
    lastErrorAt: state?.lastErrorAt ?? null,
  };
}

/** Rehace todas las hojas, también las de años anteriores. */
async function rebuildSheets(maxMs) {
  if (!sheetConfig()) return;
  await markSheets(db(), (await sheetRows()).map((r) => r.key));
  await flushSheets(maxMs);
}

module.exports = {
  stageKeys,
  attendanceKeys,
  pastAttendanceKeys,
  markSheets,
  flushSheets,
  sheetStatus,
  rebuildSheets,
};
