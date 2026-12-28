const prisma = require('../config/prisma');
const { audit } = require('../utils/auditLog');

const ROW = { id: 1 };
const settingsSelect = {
  enabled: true,
  text: true,
  updatedAt: true,
  actualizadoPor: { select: { name: true } },
};

const settingsView = (row) => ({
  enabled: row?.enabled ?? false,
  text: row?.text ?? '',
  updatedAt: row?.updatedAt ?? null,
  updatedBy: row?.actualizadoPor?.name ?? null,
});

/** Lo que ven las familias: si está deshabilitada, el borrador no sale del servidor. */
async function getUniforms(_req, res, next) {
  try {
    const row = await prisma.ajustesUniformes.findUnique({
      where: ROW,
      select: { enabled: true, text: true },
    });
    const enabled = row?.enabled ?? false;
    res.json({ enabled, text: enabled ? row.text : null });
  } catch (err) {
    next(err);
  }
}

async function getSettings(_req, res, next) {
  try {
    res.json(
      settingsView(await prisma.ajustesUniformes.findUnique({ where: ROW, select: settingsSelect }))
    );
  } catch (err) {
    next(err);
  }
}

async function updateSettings(req, res, next) {
  try {
    const { enabled, text } = req.body;
    const data = { enabled, text, updatedById: req.user.id };
    const row = await prisma.ajustesUniformes.upsert({
      where: ROW,
      create: { ...ROW, ...data },
      update: data,
      select: settingsSelect,
    });
    audit(req, 'uniforms.update', { enabled });
    res.json(settingsView(row));
  } catch (err) {
    next(err);
  }
}

module.exports = { getUniforms, getSettings, updateSettings };
