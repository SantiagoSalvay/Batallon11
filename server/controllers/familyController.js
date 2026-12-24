const prisma = require('../config/prisma');
const { encrypt, decrypt } = require('../utils/cryptoAtRest');
const { dniHash } = require('../utils/dniHash');
const { audit } = require('../utils/auditLog');
const { isoDay, ageFrom, parseId, readDni, readHealth, emergencyOf } = require('../utils/memberView');
const { stageForAge } = require('../../shared/stages');
const { version: textsVersion } = require('../../shared/legal.json');

const MAX_MEMBERS = 10;
const withHealth = { fichaSalud: true };

const isAdult = (account) => ageFrom(account.birthDate) >= 18;

function familyMember(m) {
  return {
    id: m.id,
    isSelf: m.titularId !== null,
    relationship: m.relationship,
    firstName: m.firstName,
    lastName: m.lastName,
    dni: readDni(m),
    birthDate: isoDay(m.birthDate),
    age: ageFrom(m.birthDate),
    stageSlug: m.stageSlug,
    emergency: emergencyOf(m),
    photoConsentAt: m.photoConsentAt,
    photoConsentRevokedAt: m.photoConsentRevokedAt,
    deactivatedAt: m.deactivatedAt,
    health: readHealth(m),
    healthUpdatedAt: m.fichaSalud?.updatedAt ?? null,
    healthConsentAt: m.fichaSalud?.consentAt ?? null,
  };
}

const personData = ({ firstName, lastName, dni, birthDate }) => ({
  firstName,
  lastName,
  dniEncrypted: encrypt(dni),
  dniHash: dniHash(dni),
  birthDate: new Date(birthDate),
});

const emergencyData = (emergency) => ({
  emergencyName: emergency?.name ?? null,
  emergencyRelationship: emergency?.relationship ?? null,
  emergencyPhone: emergency?.phone ?? null,
});

/** Un permiso que nunca se dio no se puede retirar: queda como estaba. */
function photoConsentData(granted, member) {
  if (granted) {
    return {
      photoConsentAt: new Date(),
      photoConsentRevokedAt: null,
      photoTextsVersion: textsVersion,
    };
  }
  const isActive = member?.photoConsentAt && !member.photoConsentRevokedAt;
  return isActive ? { photoConsentRevokedAt: new Date() } : {};
}

function alreadyAdded(res) {
  return res
    .status(409)
    .json({ code: 'ALREADY_ADDED', message: 'Ya anotaste a una persona con ese DNI en tu cuenta.' });
}

function ownDni(res) {
  const message = 'Ese es tu DNI. Revisalo o, si querés anotarte vos, usá "Anotarme a mí".';
  return res
    .status(400)
    .json({ message: 'Datos de entrada inválidos.', errors: [{ field: 'dni', message }] });
}

/** Pone en fila los cambios de una misma cuenta hasta que termina la transacción. */
const lockAccount = (tx, userId) =>
  tx.$queryRaw`SELECT "id" FROM "usuarios" WHERE "id" = ${userId} FOR UPDATE`;

/**
 * Deja en req.member a una persona de esta cuenta; ajena o inexistente es 404. De baja
 * también, salvo que el pedido sea para retirar un permiso.
 */
const loadOwnMember = (isWithdrawal) => async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    const where = { id, userId: req.user.id, ...(!isWithdrawal(req) && { deactivatedAt: null }) };
    const member = id !== null && (await prisma.integrante.findFirst({ where }));
    if (!member) return res.status(404).json({ message: 'Persona no encontrada' });
    req.member = member;
    req.memberWhere = where;
    next();
  } catch (err) {
    next(err);
  }
};
const loadActiveMember = loadOwnMember(() => false);
const loadMemberForPhotos = loadOwnMember((req) => req.body?.granted === false);
const loadAnyMember = loadOwnMember(() => true);

/** Repite la propiedad y la baja en el UPDATE: si cambiaron recién, Prisma da P2025 (404). */
function updateOwn(req, data) {
  return prisma.integrante.update({
    where: req.memberWhere,
    data,
    include: withHealth,
  });
}

async function getFamily(req, res, next) {
  try {
    const user = await prisma.usuario.findUnique({
      where: { id: req.user.id },
      select: {
        email: true,
        googleSub: true,
        datosRegistrado: true,
        integrantes: { include: withHealth, orderBy: { id: 'asc' } },
      },
    });
    const d = user?.datosRegistrado;
    if (!d) return res.status(404).json({ message: 'Cuenta no encontrada' });

    res.json({
      account: {
        firstName: d.firstName,
        lastName: d.lastName,
        email: user.email,
        dni: decrypt(d.dniEncrypted),
        birthDate: isoDay(d.birthDate),
        address: d.address,
        phone: d.phone,
        googleLinked: user.googleSub !== null,
        canEnroll: isAdult(d),
      },
      members: user.integrantes.map(familyMember),
      maxMembers: MAX_MEMBERS,
    });
  } catch (err) {
    next(err);
  }
}

/** Si un menor pudiera corregir su fecha de nacimiento, esquivaría la revisión del ADMIN. */
async function requireAdultAccount(req, res, next) {
  try {
    const account = await prisma.datosRegistrado.findUnique({ where: { userId: req.user.id } });
    if (account && !isAdult(account)) {
      const message =
        'Esta cuenta es de una persona menor de 18 años. Para corregir los datos, escribile al batallón.';
      return res.status(403).json({ message });
    }
    next();
  } catch (err) {
    next(err);
  }
}

async function updateAccount(req, res, next) {
  try {
    const userId = req.user.id;
    const { address, phone } = req.body;
    const { dniHash: hash, ...person } = personData(req.body);
    await prisma.$transaction(async (tx) => {
      await lockAccount(tx, userId);
      await tx.datosRegistrado.update({ where: { userId }, data: { ...person, address, phone } });
      await tx.usuario.update({ where: { id: userId }, data: { name: person.firstName } });
      // También si está de baja: al reactivarse tiene que coincidir con la cuenta.
      await tx.integrante.updateMany({
        where: { titularId: userId },
        data: { ...person, dniHash: hash },
      });
    });
    audit(req, 'family.account.update');
    return getFamily(req, res, next);
  } catch (err) {
    if (err.code === 'P2002') return alreadyAdded(res);
    next(err);
  }
}

async function addMember(req, res, next) {
  try {
    const userId = req.user.id;
    const { isSelf = false, emergency, photoConsent, relationship = null, ...child } = req.body;

    const { reject, member } = await prisma.$transaction(async (tx) => {
      await lockAccount(tx, userId);
      const account = await tx.datosRegistrado.findUnique({ where: { userId } });
      if (!account || !isAdult(account)) {
        const message = 'Para anotar personas, la cuenta tiene que ser de alguien de 18 años o más.';
        return { reject: () => res.status(403).json({ message }) };
      }

      const accountDni = decrypt(account.dniEncrypted);
      if (child.dni === accountDni) return { reject: () => ownDni(res) };
      const person = personData(
        isSelf ? { ...account, dni: accountDni } : child
      );

      const members = await tx.integrante.findMany({ where: { userId } });
      const existing =
        (isSelf && members.find((m) => m.titularId === userId)) ||
        members.find((m) => m.dniHash === person.dniHash);
      if (existing && !existing.deactivatedAt) return { reject: () => alreadyAdded(res) };

      const data = {
        ...person,
        titularId: isSelf ? userId : null,
        relationship,
        ...emergencyData(emergency),
        ...photoConsentData(photoConsent, existing),
      };
      if (existing) {
        return {
          member: await tx.integrante.update({
            where: { id: existing.id },
            data: { ...data, deactivatedAt: null },
            include: withHealth,
          }),
        };
      }

      // Cuentan también las de baja: si no, agregar y dar de baja no tendría fin.
      if (members.length >= MAX_MEMBERS) {
        const message = `Llegaste al máximo de ${MAX_MEMBERS} personas por cuenta, contando las dadas de baja. Comunicate con el batallón.`;
        return { reject: () => res.status(409).json({ message }) };
      }
      return {
        member: await tx.integrante.create({
          data: { ...data, userId, stageSlug: stageForAge(ageFrom(person.birthDate))?.slug ?? null },
          include: withHealth,
        }),
      };
    });
    if (reject) return reject();

    audit(req, 'family.member.add', { childId: member.id });
    res.status(201).json(familyMember(member));
  } catch (err) {
    if (err.code === 'P2002') return alreadyAdded(res);
    next(err);
  }
}

async function updateMember(req, res, next) {
  try {
    const { emergency, relationship, ...child } = req.body;
    let person = {};
    if (req.member.titularId === null) {
      const account = await prisma.datosRegistrado.findUnique({ where: { userId: req.user.id } });
      if (child.dni === decrypt(account.dniEncrypted)) return ownDni(res);
      person = { ...personData(child), relationship };
    }
    const member = await updateOwn(req, { ...person, ...emergencyData(emergency) });
    audit(req, 'family.member.update', { childId: member.id });
    res.json(familyMember(member));
  } catch (err) {
    if (err.code === 'P2002') return alreadyAdded(res);
    next(err);
  }
}

async function setPhotoConsent(req, res, next) {
  try {
    const { granted } = req.body;
    const member = await updateOwn(req, photoConsentData(granted, req.member));
    audit(req, granted ? 'family.photo_consent.grant' : 'family.photo_consent.revoke', {
      childId: member.id,
    });
    res.json(familyMember(member));
  } catch (err) {
    next(err);
  }
}

async function saveHealth(req, res, next) {
  try {
    const now = new Date();
    const record = {
      dataEncrypted: encrypt(JSON.stringify(req.body.health)),
      consentAt: now,
      textsVersion,
      consentBy: req.member.titularId === null ? 'ADULTO' : 'TITULAR',
      updatedAt: now,
    };
    const member = await updateOwn(req, {
      fichaSalud: { upsert: { create: record, update: record } },
    });
    audit(req, 'family.health.save', { childId: member.id });
    res.json(familyMember(member));
  } catch (err) {
    next(err);
  }
}

async function deleteHealth(req, res, next) {
  try {
    await prisma.fichaSalud.deleteMany({ where: { integranteId: req.member.id } });
    audit(req, 'family.health.delete', { childId: req.member.id });
    res.json(familyMember({ ...req.member, fichaSalud: null }));
  } catch (err) {
    next(err);
  }
}

async function deactivateMember(req, res, next) {
  try {
    const member = await updateOwn(req, { deactivatedAt: new Date() });
    audit(req, 'family.member.deactivate', { childId: member.id });
    res.json(familyMember(member));
  } catch (err) {
    next(err);
  }
}

module.exports = {
  loadActiveMember,
  loadMemberForPhotos,
  loadAnyMember,
  getFamily,
  requireAdultAccount,
  updateAccount,
  addMember,
  updateMember,
  setPhotoConsent,
  saveHealth,
  deleteHealth,
  deactivateMember,
};
