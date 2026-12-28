const prisma = require('../config/prisma');
const sheets = require('./sheets');
const { today } = require('./age');

/**
 * Pone en fila los cambios de una misma cuenta. Bloquea también la verificación: si el ADMIN
 * aprueba a la vez, o ve a la persona recién anotada o ya la encuentra verificada.
 */
async function lockAccount(tx, userId) {
  await tx.$queryRaw`SELECT "id" FROM "usuarios" WHERE "id" = ${userId} FOR UPDATE`;
  await tx.$queryRaw`SELECT "userId" FROM "verificaciones_identidad" WHERE "userId" = ${userId} FOR UPDATE`;
}

/**
 * Bloquea a estas personas para que la etapa que se lee sea la que se cambia. Recibe los
 * identificadores públicos y devuelve los internos de las que existen.
 */
async function lockMembers(tx, publicIds) {
  const rows = await tx.$queryRaw`
    SELECT "id" FROM "integrantes" WHERE "idPublico" = ANY(${publicIds}::text[]::uuid[])
    ORDER BY "id" FOR UPDATE`;
  return rows.map((row) => row.id);
}

/** Las hojas de asistencia donde figuran: la de este año y las de las listas que ya tienen. */
async function attendanceSheets(tx, members) {
  const lists = await tx.listaAsistencia.findMany({
    where: { asistencias: { some: { integranteId: { in: members.map((m) => m.id) } } } },
    select: { stageSlug: true, date: true },
  });
  return [
    ...members
      .filter((m) => m.stageSlug)
      .flatMap((m) => sheets.attendanceKeys(m.stageSlug, Number(today().slice(0, 4)))),
    ...lists.flatMap((l) => sheets.attendanceKeys(l.stageSlug, l.date.getUTCFullYear())),
  ];
}

/**
 * Transacción que avisa a la planilla. `mark(personas, { attendance })` marca las hojas de las
 * aprobadas; attendance va en true si cambia quién figura en la asistencia o con qué nombre.
 */
async function changeMembers(change) {
  let marked = false;
  const result = await prisma.$transaction((tx) =>
    change(tx, async (members, { attendance = false } = {}) => {
      const approved = members.filter((m) => m.approvedAt);
      if (approved.length === 0) return;
      const keys = approved.flatMap((m) => sheets.stageKeys(m.stageSlug));
      if (attendance) keys.push(...(await attendanceSheets(tx, approved)));
      await sheets.markSheets(tx, [...new Set(keys)].sort());
      marked = true;
    })
  );
  if (marked) {
    try {
      await sheets.flushSheets();
    } catch {
      // Ya se guardó y la hoja quedó marcada: se reintenta en el próximo cambio.
      // eslint-disable-next-line no-console
      console.error('[planilla] no se pudo actualizar');
    }
  }
  return result;
}

module.exports = { lockAccount, lockMembers, changeMembers };
