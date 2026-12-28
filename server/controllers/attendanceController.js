const prisma = require('../config/prisma');
const { audit } = require('../utils/auditLog');
const { today, ageOf } = require('../utils/age');
const {
  attendanceKeys,
  pastAttendanceKeys,
  markSheets,
  flushSheets,
} = require('../utils/sheets');
const { MARK_ERROR } = require('../schemas/attendanceSchemas');

const DAY_MS = 86_400_000;
const BY_NAME = [{ lastName: 'asc' }, { firstName: 'asc' }, { id: 'asc' }];

// @db.Date vuelve como medianoche UTC.
const isoDay = (date) => date.toISOString().slice(0, 10);

/** El sábado de hoy en Córdoba o, si no es sábado, el último. */
function lastSaturday() {
  const now = new Date(today());
  return isoDay(new Date(now - ((now.getUTCDay() + 1) % 7) * DAY_MS));
}

const activeIn = (stageSlug) => ({ stageSlug, deactivatedAt: null, approvedAt: { not: null } });

/** Aprobados y activos que hoy están en la etapa y ya estaban anotados ese día. */
function rosterWhere(stageSlug, date) {
  // shortcut: Córdoba es UTC-3 fijo; revisar si Argentina vuelve al horario de verano.
  const dayEnd = new Date(Date.parse(`${date}T00:00:00-03:00`) + DAY_MS);
  return { ...activeIn(stageSlug), createdAt: { lt: dayEnd } };
}

async function loadList(db, stageSlug, date) {
  const day = new Date(date);
  // La versión se lee antes que las marcas: si alguien guarda en el medio, queda
  // vieja y el próximo guardado da 409. Al revés, lo pisaría en silencio.
  const list = await db.listaAsistencia.findUnique({
    where: { stageSlug_date: { stageSlug, date: day } },
    select: { version: true, savedAt: true, guardadaPor: { select: { name: true } } },
  });
  const people = await db.integrante.findMany({
    where: rosterWhere(stageSlug, date),
    select: {
      publicId: true,
      firstName: true,
      lastName: true,
      birthDate: true,
      // Sin filtrar por lista: si cambió de etapa, se ve lo que cargó la anterior.
      asistencias: { where: { date: day }, select: { present: true } },
    },
    orderBy: BY_NAME,
  });

  return {
    stageSlug,
    date,
    lastSaturday: lastSaturday(),
    taken: Boolean(list),
    version: list?.version ?? 0,
    savedAt: list?.savedAt ?? null,
    savedBy: list?.guardadaPor?.name ?? null,
    items: people.map(({ publicId, firstName, lastName, birthDate, asistencias }) => ({
      id: publicId,
      firstName,
      lastName,
      age: ageOf(isoDay(birthDate)),
      present: asistencias[0]?.present ?? null,
    })),
  };
}

async function getAttendance(req, res, next) {
  try {
    const { stageSlug, date } = req.validatedQuery;
    res.json(await loadList(prisma, stageSlug, date ?? lastSaturday()));
  } catch (err) {
    next(err);
  }
}

const conflict = () => Object.assign(new Error('CONFLICT'), { code: 'CONFLICT' });
// P2002: otra persona creó la lista o la marca a la vez. P2003: eliminaron a un
// integrante. P2034: la base cortó una de dos transacciones cruzadas.
const CONFLICT_CODES = new Set(['CONFLICT', 'P2002', 'P2003', 'P2034']);

async function saveAttendance(req, res, next) {
  const { stageSlug, date, version, entries } = req.body;
  const day = new Date(date);
  const savedById = req.user.id;
  const saved = { savedById, savedAt: new Date() };

  try {
    const { listId, count, list } = await prisma.$transaction(
      async (tx) => {
        // Primero la lista: el índice único o la versión en el WHERE frenan al segundo.
        if (version === 0) {
          await tx.listaAsistencia.create({ data: { stageSlug, date: day, ...saved } });
        } else {
          const { count } = await tx.listaAsistencia.updateMany({
            where: { stageSlug, date: day, version },
            data: { version: { increment: 1 }, ...saved },
          });
          if (count === 0) throw conflict();
        }
        const { id: listaId } = await tx.listaAsistencia.findUnique({
          where: { stageSlug_date: { stageSlug, date: day } },
          select: { id: true },
        });

        const roster = await tx.integrante.findMany({
          where: rosterWhere(stageSlug, date),
          select: { id: true, publicId: true },
        });
        const ids = new Map(roster.map((p) => [p.publicId, p.id]));
        if (ids.size !== entries.length || entries.some((e) => !ids.has(e.id))) throw conflict();
        const people = entries.map((e) => ({ id: ids.get(e.id), present: e.present }));
        // Por id interno, el orden en que otros cambios bloquean a las personas.
        const marked = people.filter((p) => p.present !== null).sort((a, b) => a.id - b.id);
        const unmarked = people.filter((p) => p.present === null).map((p) => p.id);

        // Una marca que ya existe se corrige, no se borra.
        const erased = await tx.asistencia.count({
          where: { date: day, integranteId: { in: unmarked } },
        });
        if (erased > 0) throw Object.assign(new Error('MARK_REQUIRED'), { code: 'MARK_REQUIRED' });

        const markedIds = marked.map((e) => e.id);
        // La marca puede venir de la lista de otra etapa, que en años anteriores tiene su hoja.
        const pastKeys = await pastAttendanceKeys(tx, markedIds);
        // Reemplaza solo a los de esta lista: quien ya no la integra conserva su marca.
        await tx.asistencia.deleteMany({ where: { date: day, integranteId: { in: markedIds } } });
        await tx.asistencia.createMany({
          data: marked.map(({ id, present }) => ({
            integranteId: id,
            date: day,
            listaId,
            present,
            savedById,
          })),
        });
        // Al final, como en los cambios de personas: el mismo orden evita que se traben.
        await markSheets(tx, [...attendanceKeys(stageSlug, date.slice(0, 4)), ...pastKeys]);
        return { listId: listaId, count: marked.length, list: await loadList(tx, stageSlug, date) };
      },
      { maxWait: 10_000, timeout: 15_000 }
    );

    audit(req, 'attendance.save', { listId, stageSlug, date, count });
    await flushSheets();
    res.json(list);
  } catch (err) {
    if (err.code === 'MARK_REQUIRED') {
      return res.status(400).json({
        message: 'Datos de entrada inválidos.',
        errors: [{ field: 'entries', message: MARK_ERROR }],
      });
    }
    if (!CONFLICT_CODES.has(err.code)) return next(err);
    try {
      res.status(409).json({
        code: 'CONFLICT',
        message: 'La lista cambió mientras la completabas. Revisala antes de guardar.',
        current: await loadList(prisma, stageSlug, date),
      });
    } catch (loadErr) {
      next(loadErr);
    }
  }
}

async function getAttendanceHistory(req, res, next) {
  try {
    const { stageSlug, month } = req.validatedQuery;
    const year = month.slice(0, 4);
    const limit = today();
    const saturdays = [];
    const day = new Date(`${month}-01`);
    day.setUTCDate(7 - day.getUTCDay());
    while (isoDay(day).startsWith(month) && isoDay(day) <= limit) {
      saturdays.push(isoDay(day));
      day.setUTCDate(day.getUTCDate() + 7);
    }
    const active = activeIn(stageSlug);
    const inMonth = { in: saturdays.map((d) => new Date(d)) };

    const [lists, people, yearCounts] = await Promise.all([
      prisma.listaAsistencia.findMany({
        where: { stageSlug, date: inMonth },
        select: { date: true },
        orderBy: { date: 'asc' },
      }),
      prisma.integrante.findMany({
        where: active,
        select: {
          id: true,
          publicId: true,
          firstName: true,
          lastName: true,
          asistencias: { where: { date: inMonth }, select: { date: true, present: true } },
        },
        orderBy: BY_NAME,
      }),
      prisma.asistencia.groupBy({
        by: ['integranteId', 'present'],
        where: {
          integrante: active,
          date: { gte: new Date(`${year}-01-01`), lte: new Date(`${year}-12-31`) },
        },
        _count: { _all: true },
      }),
    ]);

    const years = new Map();
    for (const { integranteId, present, _count } of yearCounts) {
      const sum = years.get(integranteId) ?? { present: 0, total: 0 };
      sum.total += _count._all;
      if (present) sum.present += _count._all;
      years.set(integranteId, sum);
    }

    res.json({
      stageSlug,
      month,
      saturdays,
      taken: lists.map((l) => isoDay(l.date)),
      items: people.map(({ id, publicId, firstName, lastName, asistencias }) => ({
        id: publicId,
        firstName,
        lastName,
        marks: Object.fromEntries(asistencias.map((a) => [isoDay(a.date), a.present])),
        month: { present: asistencias.filter((a) => a.present).length, total: asistencias.length },
        year: years.get(id) ?? { present: 0, total: 0 },
      })),
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { getAttendance, saveAttendance, getAttendanceHistory };
