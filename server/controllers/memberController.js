const prisma = require('../config/prisma');
const { audit } = require('../utils/auditLog');
const { currentIdentity } = require('../utils/identity');
const { lockAccount, changeMembers } = require('../utils/memberChanges');
const { isoDay, ageFrom, readDni } = require('../utils/memberView');

const PAGE_SIZE = 20;
const isMember = { role: 'MEMBER', datosRegistrado: { isNot: null } };

function ageFields(birthDate) {
  const age = ageFrom(birthDate);
  // Las cuentas de menores son de antes de que se anotaran las familias.
  return { age, isMinor: age < 18, needsReview: age < 18 };
}

function notFound(res) {
  return res.status(404).json({ message: 'Registrado no encontrado' });
}

async function searchMembers(req, res, next) {
  try {
    const { q, page } = req.body;
    const words = q.split(/\s+/).filter(Boolean);
    const where = {
      ...isMember,
      AND: words.map((word) => {
        // Prisma no escapa los comodines de LIKE.
        const match = { contains: word.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' };
        return {
          OR: [
            { datosRegistrado: { OR: [{ firstName: match }, { lastName: match }] } },
            { email: match },
          ],
        };
      }),
    };

    const [users, total, totalMembers] = await Promise.all([
      prisma.usuario.findMany({
        where,
        select: {
          publicId: true,
          email: true,
          createdAt: true,
          datosRegistrado: {
            select: { firstName: true, lastName: true, birthDate: true, phone: true },
          },
          _count: { select: { integrantes: { where: { titularId: null, deactivatedAt: null } } } },
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
      }),
      prisma.usuario.count({ where }),
      prisma.usuario.count({ where: isMember }),
    ]);

    res.json({
      items: users.map(({ publicId, email, createdAt, datosRegistrado: d, _count }) => ({
        id: publicId,
        firstName: d.firstName,
        lastName: d.lastName,
        ...ageFields(d.birthDate),
        phone: d.phone,
        email,
        createdAt,
        childrenCount: _count.integrantes,
      })),
      page,
      pageSize: PAGE_SIZE,
      total,
      totalMembers,
    });
  } catch (err) {
    next(err);
  }
}

async function getMember(req, res, next) {
  try {
    const user = await prisma.usuario.findFirst({
      where: { publicId: req.params.id, ...isMember },
      select: {
        id: true,
        publicId: true,
        email: true,
        createdAt: true,
        googleSub: true,
        datosRegistrado: true,
        verificacion: {
          select: {
            status: true,
            method: true,
            submittedAt: true,
            decidedAt: true,
            decididaPor: { select: { name: true } },
          },
        },
        integrantes: {
          select: {
            publicId: true,
            titularId: true,
            firstName: true,
            lastName: true,
            birthDate: true,
            stageSlug: true,
            deactivatedAt: true,
          },
          orderBy: { id: 'asc' },
        },
      },
    });
    if (!user) return notFound(res);

    const d = user.datosRegistrado;
    const v = currentIdentity(user.verificacion);
    audit(req, 'member.view', { memberId: user.id });
    res.json({
      id: user.publicId,
      firstName: d.firstName,
      lastName: d.lastName,
      email: user.email,
      phone: d.phone,
      address: d.address,
      dni: readDni(d),
      birthDate: isoDay(d.birthDate),
      ...ageFields(d.birthDate),
      guardianName: d.guardianName,
      guardianPhone: d.guardianPhone,
      consentAt: d.consentAt,
      textsVersion: d.textsVersion,
      termsAt: d.termsAt,
      consentBy: d.consentBy,
      photoConsentAt: d.photoConsentAt,
      photoConsentRevokedAt: d.photoConsentRevokedAt,
      createdAt: user.createdAt,
      googleLinked: user.googleSub !== null,
      identity: {
        status: v?.status ?? 'FALTA',
        method: v?.method ?? null,
        decidedAt: v?.decidedAt ?? null,
        decidedBy: v?.decididaPor?.name ?? null,
      },
      children: user.integrantes.map((m) => ({
        id: m.publicId,
        firstName: m.firstName,
        lastName: m.lastName,
        age: ageFrom(m.birthDate),
        stageSlug: m.stageSlug,
        isSelf: m.titularId !== null,
        deactivatedAt: m.deactivatedAt,
      })),
    });
  } catch (err) {
    next(err);
  }
}

async function revokePhotoConsent(req, res, next) {
  try {
    const { id: publicId } = req.params;
    // Las condiciones van en el UPDATE: dos pedidos a la vez no pisan la primera fecha.
    const { count } = await prisma.datosRegistrado.updateMany({
      where: {
        usuario: { publicId, role: 'MEMBER' },
        photoConsentAt: { not: null },
        photoConsentRevokedAt: null,
      },
      data: { photoConsentRevokedAt: new Date() },
    });
    const user = await prisma.usuario.findFirst({
      where: { publicId, ...isMember },
      select: { id: true, datosRegistrado: { select: { photoConsentRevokedAt: true } } },
    });
    if (!user) return notFound(res);
    if (count > 0) audit(req, 'member.photo_consent.revoke', { memberId: user.id });
    const { photoConsentRevokedAt } = user.datosRegistrado;
    if (!photoConsentRevokedAt) {
      return res.status(409).json({ message: 'Esta persona no autorizó la publicación de fotos.' });
    }
    res.json({ photoConsentRevokedAt });
  } catch (err) {
    next(err);
  }
}

async function deleteMember(req, res, next) {
  try {
    // El rol va en el mismo DELETE: entre mirar y borrar, la cuenta podría pasar al equipo.
    const { status, id } = await changeMembers(async (tx, mark) => {
      const user = await tx.usuario.findUnique({
        where: { publicId: req.params.id },
        select: { id: true, role: true },
      });
      if (!user) return { status: 404 };
      const { id } = user;
      await lockAccount(tx, id);
      const members = await tx.integrante.findMany({
        where: { userId: id, usuario: { role: 'MEMBER' } },
      });
      await mark(members, { attendance: true });
      const deleted = await tx.usuario.deleteMany({ where: { id, role: 'MEMBER' } });
      if (deleted.count > 0) return { status: 200, id };
      // Una cuenta de familia que ya no está: la borraron recién desde otro lado.
      return { status: user.role === 'MEMBER' ? 404 : 403 };
    });
    if (status === 404) return notFound(res);
    if (status === 403) {
      return res.status(403).json({ message: 'No se puede eliminar una cuenta del equipo.' });
    }

    audit(req, 'member.delete', { memberId: id });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

module.exports = { searchMembers, getMember, revokePhotoConsent, deleteMember };
