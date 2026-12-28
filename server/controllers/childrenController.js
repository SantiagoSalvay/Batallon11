const prisma = require('../config/prisma');
const { audit } = require('../utils/auditLog');
const { lockMembers, changeMembers } = require('../utils/memberChanges');
const { isoDay, ageFrom, readDni, readHealth, emergencyOf } = require('../utils/memberView');
const { stageForAge } = require('../../shared/stages');

const MAX_ROWS = 1000;
const HEALTH_QUESTIONS = ['allergies', 'conditions', 'medication', 'diet'];
const withFamily = {
  fichaSalud: true,
  usuario: {
    select: {
      publicId: true,
      email: true,
      datosRegistrado: { select: { firstName: true, lastName: true, phone: true } },
    },
  },
};

function notFound(res) {
  return res.status(404).json({ message: 'Persona no encontrada' });
}

/** Lo que esta sesión puede ver. La etapa del coordinador sale de su cuenta, no del pedido. */
function visibleTo(user) {
  if (user.role === 'ADMIN') return {};
  return { stageSlug: user.stageSlug, deactivatedAt: null, approvedAt: { not: null } };
}

function stageFilter(stageSlug) {
  if (!stageSlug) return {};
  return { stageSlug: stageSlug === 'none' ? null : stageSlug };
}

// La base puede ordenar las tildes y minúsculas al final.
const byName = (a, b) =>
  a.lastName.localeCompare(b.lastName, 'es') || a.firstName.localeCompare(b.firstName, 'es');

function responsibleOf({ usuario: { datosRegistrado: d }, relationship }) {
  return { firstName: d.firstName, lastName: d.lastName, phone: d.phone, relationship };
}

function flagsOf(m, health) {
  return {
    allergies: health?.allergies.answer === 'YES',
    medication: health?.medication.answer === 'YES',
    // Una ficha ilegible también: sin marca parecería que no tiene nada.
    talk: Boolean(m.fichaSalud) && (!health || HEALTH_QUESTIONS.some((k) => health[k].answer === 'TALK')),
    noHealth: !m.fichaSalud,
  };
}

function suggestedStage(m) {
  if (m.stageSlug === 'soles') return null;
  const due = stageForAge(ageFrom(m.birthDate))?.slug ?? null;
  return due === m.stageSlug ? null : due;
}

/** De estas personas, las que comparten DNI con alguien de otra cuenta. */
async function findDuplicates(members) {
  const same = await prisma.integrante.findMany({
    where: { dniHash: { in: members.map((m) => m.dniHash) } },
    select: { dniHash: true, userId: true },
  });
  const families = new Map();
  for (const { dniHash, userId } of same) {
    families.set(dniHash, (families.get(dniHash) ?? new Set()).add(userId));
  }
  return new Set(members.filter((m) => families.get(m.dniHash)?.size > 1).map((m) => m.id));
}

/** duplicates es null si quien mira no es ADMIN: esos datos no viajan. */
function childRow(m, health, duplicates) {
  return {
    id: m.publicId,
    firstName: m.firstName,
    lastName: m.lastName,
    age: ageFrom(m.birthDate),
    stageSlug: m.stageSlug,
    isSelf: m.titularId !== null,
    responsible: responsibleOf(m),
    flags: flagsOf(m, health),
    ...(duplicates && {
      familyId: m.usuario.publicId,
      suggestedStageSlug: suggestedStage(m),
      possibleDuplicate: duplicates.has(m.id),
      deactivatedAt: m.deactivatedAt,
      approved: m.approvedAt !== null,
    }),
  };
}

const duplicatesFor = (user, members) => (user.role === 'ADMIN' ? findDuplicates(members) : null);

async function searchChildren(req, res, next) {
  try {
    const { stageSlug, status, q } = req.body;
    const inStatus = { deactivatedAt: status === 'active' ? null : { not: null } };
    const where = {
      ...stageFilter(stageSlug),
      ...inStatus,
      ...visibleTo(req.user),
      AND: q
        .split(/\s+/)
        .filter(Boolean)
        .map((word) => {
          // Prisma no escapa los comodines de LIKE.
          const match = { contains: word.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' };
          return { OR: [{ firstName: match }, { lastName: match }] };
        }),
    };
    const isAdmin = req.user.role === 'ADMIN';
    const [members, total, byStage] = await Promise.all([
      prisma.integrante.findMany({
        where,
        include: withFamily,
        orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }, { id: 'asc' }],
        take: MAX_ROWS,
      }),
      prisma.integrante.count({ where }),
      isAdmin && prisma.integrante.groupBy({ by: ['stageSlug'], where: inStatus, _count: true }),
    ]);
    const duplicates = await duplicatesFor(req.user, members);
    res.json({
      items: members.sort(byName).map((m) => childRow(m, readHealth(m), duplicates)),
      total,
      // Cuántos hay en cada etapa, para las ventanas del ADMIN.
      ...(isAdmin && {
        counts: Object.fromEntries(byStage.map((g) => [g.stageSlug ?? 'none', g._count])),
      }),
    });
  } catch (err) {
    next(err);
  }
}

async function getChild(req, res, next) {
  try {
    const m = await prisma.integrante.findFirst({
      where: { publicId: req.params.id, ...visibleTo(req.user) },
      include: withFamily,
    });
    if (!m) return notFound(res);

    const health = readHealth(m);
    const row = childRow(m, health, await duplicatesFor(req.user, [m]));
    audit(req, 'child.view', { childId: m.id });
    res.json({
      ...row,
      responsible: { ...row.responsible, email: m.usuario.email },
      dni: readDni(m),
      birthDate: isoDay(m.birthDate),
      emergency: emergencyOf(m),
      health,
      healthUpdatedAt: m.fichaSalud?.updatedAt ?? null,
      photoConsentAt: m.photoConsentAt,
      photoConsentRevokedAt: m.photoConsentRevokedAt,
      createdAt: m.createdAt,
    });
  } catch (err) {
    next(err);
  }
}

async function printChildren(req, res, next) {
  try {
    const { stageSlug } = req.body;
    const members = await prisma.integrante.findMany({
      where: {
        ...stageFilter(stageSlug),
        deactivatedAt: null,
        approvedAt: { not: null },
        ...visibleTo(req.user),
      },
      include: { usuario: withFamily.usuario },
      take: MAX_ROWS,
    });
    audit(req, 'children.print', { stageSlug: stageSlug ?? null, count: members.length });
    res.json({
      items: members.sort(byName).map((m) => ({
        id: m.publicId,
        firstName: m.firstName,
        lastName: m.lastName,
        dni: readDni(m),
        age: ageFrom(m.birthDate),
        responsible: responsibleOf(m),
        emergency: emergencyOf(m),
      })),
    });
  } catch (err) {
    next(err);
  }
}

async function changeStage(req, res, next) {
  try {
    const { ids: publicIds, stageSlug } = req.body;
    const ids = await changeMembers(async (tx, mark) => {
      const locked = await lockMembers(tx, publicIds);
      const where = { id: { in: locked }, deactivatedAt: null };
      const before = await tx.integrante.findMany({ where });
      const { count } = await tx.integrante.updateMany({
        where,
        data: { stageSlug },
      });
      // El error deshace la transacción: o cambian todos, o ninguno.
      if (count !== publicIds.length) {
        throw Object.assign(new Error('Alguna de las personas ya no está. No se cambió ninguna etapa.'), {
          status: 404,
        });
      }
      await mark([...before, ...before.map((m) => ({ ...m, stageSlug }))], { attendance: true });
      return locked;
    });
    audit(req, 'child.stage.change', { childIds: ids, stageSlug });
    res.json({ updated: ids.length });
  } catch (err) {
    next(err);
  }
}

async function deactivateChild(req, res, next) {
  try {
    const { id: publicId } = req.params;
    const id = await changeMembers(async (tx, mark) => {
      const { count } = await tx.integrante.updateMany({
        where: { publicId, deactivatedAt: null },
        data: { deactivatedAt: new Date() },
      });
      if (count === 0) return null;
      const members = await tx.integrante.findMany({ where: { publicId } });
      await mark(members, { attendance: true });
      return members[0].id;
    });
    if (id === null) return notFound(res);
    audit(req, 'child.deactivate', { childId: id });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

async function deleteChild(req, res, next) {
  try {
    const deletedId = await changeMembers(async (tx, mark) => {
      const [id] = await lockMembers(tx, [req.params.id]);
      if (id === undefined) return null;
      // Antes de borrar: después ya no se sabe en qué listas estaba.
      await mark(await tx.integrante.findMany({ where: { id } }), { attendance: true });
      await tx.integrante.deleteMany({ where: { id } });
      return id;
    });
    if (deletedId === null) return notFound(res);
    audit(req, 'child.delete', { childId: deletedId });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  searchChildren,
  getChild,
  printChildren,
  changeStage,
  deactivateChild,
  deleteChild,
};
