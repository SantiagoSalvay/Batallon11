const prisma = require('../config/prisma');
const { encrypt } = require('../utils/cryptoAtRest');
const { dniHash } = require('../utils/dniHash');
const { audit } = require('../utils/auditLog');
const { canAddMembers, identityView, isVerified, resetIdentity } = require('../utils/identity');
const { lockAccount, changeMembers } = require('../utils/memberChanges');
const { isoDay, ageFrom, parseId, readDni, readHealth, emergencyOf } = require('../utils/memberView');
const { newPersonalData } = require('./authController');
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
    approved: m.approvedAt !== null,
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

/** Con otro DNI es otra persona: la aprobación no pasa a ella si la cuenta no está verificada. */
const approvalAfter = (member, newDniHash, identity) =>
  member.dniHash === newDniHash || isVerified(identity) ? member.approvedAt : null;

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
function updateOwn(req, data, sheetOptions) {
  return changeMembers(async (tx, mark) => {
    const member = await tx.integrante.update({
      where: req.memberWhere,
      data,
      include: withHealth,
    });
    await mark([member], sheetOptions);
    return member;
  });
}

/** Entró con Google y todavía no cargó sus datos. */
function familyWithoutData(user) {
  const empty = { lastName: '', dni: '', birthDate: '', address: '', phone: '' };
  return {
    account: {
      ...empty,
      firstName: user.name ?? '',
      email: user.email,
      googleLinked: user.googleSub !== null,
      needsData: true,
      canEnroll: true,
      canAdd: false,
    },
    identity: identityView(null),
    members: [],
    maxMembers: MAX_MEMBERS,
  };
}

async function getFamily(req, res, next) {
  try {
    const user = await prisma.usuario.findUnique({
      where: { id: req.user.id },
      select: {
        email: true,
        name: true,
        googleSub: true,
        datosRegistrado: true,
        verificacion: true,
        integrantes: { include: withHealth, orderBy: { id: 'asc' } },
      },
    });
    const d = user?.datosRegistrado;
    if (!user) return res.status(404).json({ message: 'Cuenta no encontrada' });
    if (!d) return res.json(familyWithoutData(user));

    res.json({
      account: {
        firstName: d.firstName,
        lastName: d.lastName,
        email: user.email,
        dni: readDni(d),
        birthDate: isoDay(d.birthDate),
        address: d.address,
        phone: d.phone,
        googleLinked: user.googleSub !== null,
        canEnroll: isAdult(d),
        canAdd: isAdult(d) && canAddMembers(user.verificacion),
      },
      identity: identityView(user.verificacion),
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
    if (!account) return res.status(404).json({ message: 'Todavía no cargaste tus datos.' });
    if (!isAdult(account)) {
      const message =
        'Esta cuenta es de una persona menor de 18 años. Para corregir los datos, escribile al batallón.';
      return res.status(403).json({ message });
    }
    next();
  } catch (err) {
    next(err);
  }
}

async function createAccount(req, res, next) {
  try {
    const userId = req.user.id;
    await prisma.$transaction(async (tx) => {
      await tx.datosRegistrado.create({ data: { userId, ...newPersonalData(req.body) } });
      await tx.usuario.update({ where: { id: userId }, data: { name: req.body.firstName } });
    });
    audit(req, 'family.account.create');
    return getFamily(req, res, next);
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ message: 'Tus datos ya estaban guardados. Volvé a "Mi familia" para verlos.' });
    }
    next(err);
  }
}

async function updateAccount(req, res, next) {
  try {
    const userId = req.user.id;
    const { address, phone } = req.body;
    const { dniHash: hash, ...person } = personData(req.body);
    await changeMembers(async (tx, mark) => {
      await lockAccount(tx, userId);
      const before = await tx.datosRegistrado.findUnique({ where: { userId } });
      const renamed =
        before.firstName !== person.firstName || before.lastName !== person.lastName;
      // Un DNI ilegible cuenta como cambio: no se puede saber si es el que se verificó.
      const newIdentity =
        renamed ||
        readDni(before) !== req.body.dni ||
        isoDay(before.birthDate) !== req.body.birthDate;
      if (newIdentity) await resetIdentity(tx, userId);
      await tx.datosRegistrado.update({ where: { userId }, data: { ...person, address, phone } });
      await tx.usuario.update({ where: { id: userId }, data: { name: person.firstName } });

      const self = await tx.integrante.findFirst({ where: { titularId: userId } });
      let unapproved = false;
      if (self) {
        const identity = await tx.verificacionIdentidad.findUnique({ where: { userId } });
        const approvedAt = approvalAfter(self, hash, identity);
        unapproved = approvedAt !== self.approvedAt;
        // También si está de baja: al reactivarse tiene que coincidir con la cuenta.
        await tx.integrante.updateMany({
          where: { titularId: userId },
          data: { ...person, dniHash: hash, approvedAt },
        });
      }

      // Con la aprobación que tenía antes: si la perdió, hay que sacarlo de sus hojas.
      const members = (await tx.integrante.findMany({ where: { userId } })).map((m) =>
        m.id === self?.id ? { ...m, approvedAt: self.approvedAt } : m
      );
      const attendance = Boolean(self) && (renamed || unapproved);
      // Nombre y celular figuran en la fila de cada persona que anotó; el resto, solo en la suya.
      if (renamed || before.phone !== phone) await mark(members, { attendance });
      else if (newIdentity) await mark(members.filter((m) => m.id === self?.id), { attendance });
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

    const { reject, member } = await changeMembers(async (tx, mark) => {
      await lockAccount(tx, userId);
      const account = await tx.datosRegistrado.findUnique({ where: { userId } });
      if (!account || !isAdult(account)) {
        const message = 'Para anotar personas, la cuenta tiene que ser de alguien de 18 años o más.';
        return { reject: () => res.status(403).json({ message }) };
      }

      const identity = await tx.verificacionIdentidad.findUnique({ where: { userId } });
      if (!canAddMembers(identity)) {
        const message = 'Antes de anotar personas, verificá tu identidad.';
        return { reject: () => res.status(403).json({ code: 'IDENTITY_REQUIRED', message }) };
      }

      const accountDni = readDni(account);
      if (isSelf && accountDni === null) {
        const message = 'No pudimos leer tu DNI. Corregilo en tus datos, guardá y probá de nuevo.';
        return { reject: () => res.status(409).json({ message }) };
      }
      if (child.dni === accountDni) return { reject: () => ownDni(res) };
      const person = personData(isSelf ? { ...account, dni: accountDni } : child);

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
        approvedAt:
          (existing && approvalAfter(existing, person.dniHash, identity)) ??
          (isVerified(identity) ? new Date() : null),
      };
      if (existing) {
        const back = await tx.integrante.update({
          where: { id: existing.id },
          data: { ...data, deactivatedAt: null },
          include: withHealth,
        });
        await mark([back, { ...back, approvedAt: existing.approvedAt }], { attendance: true });
        return { member: back };
      }

      // Cuentan también las de baja: si no, agregar y dar de baja no tendría fin.
      if (members.length >= MAX_MEMBERS) {
        const message = `Llegaste al máximo de ${MAX_MEMBERS} personas por cuenta, contando las dadas de baja. Comunicate con el batallón.`;
        return { reject: () => res.status(409).json({ message }) };
      }
      const added = await tx.integrante.create({
        data: { ...data, userId, stageSlug: stageForAge(ageFrom(person.birthDate))?.slug ?? null },
        include: withHealth,
      });
      await mark([added], { attendance: true });
      return { member: added };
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
    const userId = req.user.id;
    const { emergency, relationship, ...child } = req.body;
    const isChild = req.member.titularId === null;
    const { reject, member } = await changeMembers(async (tx, mark) => {
      await lockAccount(tx, userId);
      const before = await tx.integrante.findFirst({ where: req.memberWhere });
      if (!before) {
        return { reject: () => res.status(404).json({ message: 'Persona no encontrada' }) };
      }
      const data = emergencyData(emergency);
      if (isChild) {
        const account = await tx.datosRegistrado.findUnique({ where: { userId } });
        if (child.dni === readDni(account)) return { reject: () => ownDni(res) };
        const identity = await tx.verificacionIdentidad.findUnique({ where: { userId } });
        const person = personData(child);
        const approvedAt = approvalAfter(before, person.dniHash, identity);
        Object.assign(data, person, { relationship, approvedAt });
      }
      const updated = await tx.integrante.update({
        where: req.memberWhere,
        data,
        include: withHealth,
      });
      // Con la aprobación que tenía antes: si la perdió, hay que sacarlo de sus hojas.
      await mark([{ ...updated, approvedAt: before.approvedAt }], { attendance: isChild });
      return { member: updated };
    });
    if (reject) return reject();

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
    await changeMembers(async (tx, mark) => {
      await tx.fichaSalud.deleteMany({ where: { integranteId: req.member.id } });
      await mark([req.member]);
    });
    audit(req, 'family.health.delete', { childId: req.member.id });
    res.json(familyMember({ ...req.member, fichaSalud: null }));
  } catch (err) {
    next(err);
  }
}

async function deactivateMember(req, res, next) {
  try {
    const member = await updateOwn(req, { deactivatedAt: new Date() }, { attendance: true });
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
  createAccount,
  updateAccount,
  addMember,
  updateMember,
  setPhotoConsent,
  saveHealth,
  deleteHealth,
  deactivateMember,
};
