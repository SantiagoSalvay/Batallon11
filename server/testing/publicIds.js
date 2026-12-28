// Solo para los tests.

/** Un identificador público fijo para cada número, así se puede seguir a cada persona. */
const publicIdOf = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

/** Dónde hay un identificador numérico en una respuesta. Tiene que dar siempre []. */
function numericIds(body, path = '') {
  if (body === null || typeof body !== 'object') return [];
  return Object.entries(body).flatMap(([key, value]) => {
    const here = path ? `${path}.${key}` : key;
    const isId = /^ids?$|Ids?$/.test(key);
    const values = Array.isArray(value) ? value : [value];
    if (isId && values.some((v) => /^\d+$/.test(String(v)))) return [here];
    return numericIds(value, here);
  });
}

module.exports = { publicIdOf, numericIds };
