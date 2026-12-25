/** Google Sheets simulado, solo para tests: aplica cada pedido entero o nada, como el real. */
const jwt = require('jsonwebtoken');

const reject = (status) => Object.assign(new Error(`falso ${status}`), { status });

function createFakeGoogle({ publicKey, sheets = [{ sheetId: 0, title: 'Hoja 1' }] }) {
  let nextId = 1000;
  const book = new Map();
  const add = ({ sheetId, title, index = book.size }) => {
    const all = [...book.values()];
    if (book.has(sheetId) || all.some((s) => s.title.toLowerCase() === title.toLowerCase())) {
      throw reject(400);
    }
    all.splice(index, 0, { sheetId, title, rows: [], formats: [], protections: [], grid: {} });
    book.clear();
    all.forEach((s) => book.set(s.sheetId, s));
  };
  sheets.forEach(add);

  const google = { book, calls: [], bodies: [], before: null, after: null };
  google.titles = () => [...book.values()].map((s) => s.title);
  google.sheet = (title) => [...book.values()].find((s) => s.title === title);
  /** Valores sin formato, desde los encabezados. */
  google.table = (title) =>
    google.sheet(title).rows.slice(1).map((r) =>
      (r.values ?? []).map((c) => c.userEnteredValue?.stringValue ?? c.userEnteredValue?.numberValue ?? null)
    );

  const need = (sheetId) => {
    if (!book.has(sheetId)) throw reject(400);
    return book.get(sheetId);
  };
  const apply = {
    addSheet: ({ properties }) => add(properties),
    updateSheetProperties: ({ properties: { sheetId, title, gridProperties } }) => {
      const sheet = need(sheetId);
      if (title) {
        const other = [...book.values()].find((s) => s.title.toLowerCase() === title.toLowerCase());
        if (other && other !== sheet) throw reject(400);
        sheet.title = title;
      }
      if (gridProperties) {
        if (gridProperties.frozenRowCount >= gridProperties.rowCount) throw reject(400);
        if (gridProperties.frozenColumnCount >= gridProperties.columnCount) throw reject(400);
        sheet.grid = gridProperties;
      }
    },
    updateCells: ({ range, rows }) => {
      const sheet = need(range.sheetId);
      const { rowCount, columnCount } = sheet.grid;
      if (rows.length > rowCount || rows.some((r) => r.values.length > columnCount)) throw reject(400);
      sheet.rows = rows;
      sheet.formats = [];
    },
    repeatCell: ({ range, cell }) => {
      need(range.sheetId).formats.push({ range, ...cell.userEnteredFormat });
    },
    setBasicFilter: ({ filter }) => {
      const sheet = need(filter.range.sheetId);
      if (filter.range.endRowIndex > sheet.grid.rowCount) throw reject(400);
      sheet.filter = filter.range;
    },
    autoResizeDimensions: ({ dimensions }) => void need(dimensions.sheetId),
    updateDimensionProperties: ({ range }) => void need(range.sheetId),
    addProtectedRange: ({ protectedRange }) => {
      const saved = { ...protectedRange, protectedRangeId: (nextId += 1) };
      need(protectedRange.range.sheetId).protections.push(saved);
      return { protectedRange: saved };
    },
    deleteProtectedRange: ({ protectedRangeId }) => {
      const sheet = [...book.values()].find((s) =>
        s.protections.some((p) => p.protectedRangeId === protectedRangeId)
      );
      if (!sheet) throw reject(400);
      sheet.protections = sheet.protections.filter((p) => p.protectedRangeId !== protectedRangeId);
    },
  };

  google.batch = ({ requests }) => {
    const saved = structuredClone([...book.values()]);
    try {
      return requests.map((request) => {
        const [[name, body]] = Object.entries(request);
        const result = apply[name](body);
        return result ? { [name]: result } : {};
      });
    } catch (err) {
      book.clear();
      saved.forEach((s) => book.set(s.sheetId, s));
      throw err;
    }
  };

  const answer = (url, { method = 'GET', body, headers }) => {
    if (url === 'https://oauth2.googleapis.com/token') {
      const claims = jwt.verify(body.get('assertion'), publicKey, {
        algorithms: ['RS256'],
        audience: url,
      });
      if (claims.scope !== 'https://www.googleapis.com/auth/spreadsheets') throw reject(400);
      return { access_token: 'token-falso', expires_in: 3600 };
    }
    if (!url.startsWith('https://sheets.googleapis.com/v4/spreadsheets/planilla-falsa')) throw reject(404);
    if (headers.Authorization !== 'Bearer token-falso') throw reject(401);
    if (method === 'GET') {
      return {
        sheets: [...book.values()].map(({ sheetId, title, protections }) => ({
          properties: { sheetId, title },
          ...(protections.length && { protectedRanges: protections }),
        })),
      };
    }
    google.bodies.push(body);
    return { replies: google.batch(JSON.parse(body)) };
  };

  /** Reemplaza a fetch. before y after pueden demorar o fallar. */
  google.fetch = async (url, options = {}) => {
    const kind = url.endsWith('/token') ? 'token' : options.method === 'POST' ? 'write' : 'read';
    google.calls.push(kind);
    try {
      await google.before?.(kind, options);
      const result = structuredClone(answer(String(url), options));
      await google.after?.(kind, options);
      return { ok: true, status: 200, json: async () => result };
    } catch (err) {
      if (!err.status) throw err;
      return { ok: false, status: err.status, json: async () => ({}) };
    }
  };
  return google;
}

module.exports = { createFakeGoogle };
