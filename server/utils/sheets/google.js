const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const API_URL = 'https://sheets.googleapis.com/v4/spreadsheets';
const SCOPE = 'https://www.googleapis.com/auth/spreadsheets';

let cachedToken = null;

/** Solo el código: el mensaje de Google puede citar lo que se mandó. */
class GoogleError extends Error {
  constructor(status) {
    super(`Google respondió ${status}`);
    this.status = status;
  }
}

/** null si falta alguna de las tres variables: la planilla queda sin conectar. */
function sheetConfig() {
  const id = process.env.GOOGLE_SHEET_ID?.trim();
  const email = process.env.GOOGLE_SHEETS_EMAIL?.trim();
  const key = process.env.GOOGLE_SHEETS_KEY?.trim();
  return id && email && key ? { id, email, key } : null;
}

/** Sirve la clave entera o solo su contenido, con saltos reales, "\n" escritos o sin saltos. */
function privateKey(raw) {
  const base64 = raw
    .replace(/-----[^-]+-----/g, '')
    .replace(/\\[nr]/g, '')
    .replace(/[^A-Za-z0-9+/=]/g, '');
  return crypto.createPrivateKey({ key: Buffer.from(base64, 'base64'), format: 'der', type: 'pkcs8' });
}

async function request(url, options, deadline) {
  const left = deadline - Date.now();
  if (left <= 0) throw new Error('Sin tiempo');
  const res = await fetch(url, { ...options, signal: AbortSignal.timeout(left) });
  if (!res.ok) throw new GoogleError(res.status);
  return res.json();
}

async function accessToken({ email, key }, deadline) {
  if (cachedToken?.email === email && cachedToken.expiresAt > Date.now()) return cachedToken.value;
  const assertion = jwt.sign({ scope: SCOPE }, privateKey(key), {
    algorithm: 'RS256',
    issuer: email,
    audience: TOKEN_URL,
    expiresIn: '1h',
  });
  const body = new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion,
  });
  const token = await request(TOKEN_URL, { method: 'POST', body }, deadline);
  const expiresAt = Date.now() + (token.expires_in - 60) * 1000;
  cachedToken = { email, value: token.access_token, expiresAt };
  return cachedToken.value;
}

async function callSheets(config, path, body, deadline) {
  const token = await accessToken(config, deadline);
  try {
    return await request(
      `${API_URL}/${encodeURIComponent(config.id)}${path}`,
      {
        method: body ? 'POST' : 'GET',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body,
      },
      deadline
    );
  } catch (err) {
    if (err.status === 401) cachedToken = null;
    throw err;
  }
}

/** Qué hojas hay y cuáles protege el sitio. Nunca pide el contenido de las celdas. */
async function readSheets(config, deadline) {
  const fields = 'sheets(properties(sheetId,title),protectedRanges(protectedRangeId,description))';
  const { sheets } = await callSheets(config, `?fields=${encodeURIComponent(fields)}`, null, deadline);
  return sheets;
}

/** Google aplica todos los cambios del pedido o ninguno. */
async function batchUpdate(config, requests, deadline) {
  const { replies } = await callSheets(config, ':batchUpdate', JSON.stringify({ requests }), deadline);
  return replies;
}

module.exports = { GoogleError, sheetConfig, readSheets, batchUpdate };
