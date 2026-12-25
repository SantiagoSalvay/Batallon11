const { audit } = require('../utils/auditLog');
const { sheetStatus, rebuildSheets } = require('../utils/sheets');

const REBUILD_MS = 20_000;

async function getSheet(_req, res, next) {
  try {
    res.json(await sheetStatus());
  } catch (err) {
    next(err);
  }
}

async function syncSheet(req, res, next) {
  try {
    await rebuildSheets(REBUILD_MS);
    const status = await sheetStatus();
    audit(req, 'sheet.sync', { connected: status.connected, pending: status.pending });
    res.json(status);
  } catch (err) {
    next(err);
  }
}

module.exports = { getSheet, syncSheet };
