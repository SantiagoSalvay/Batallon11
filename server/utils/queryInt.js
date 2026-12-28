/** Un entero de la dirección, con tope: Prisma falla con decimales y con números enormes. */
function queryInt(value, { fallback, min, max }) {
  const number = Math.trunc(Number(value));
  return number >= min ? Math.min(number, max) : fallback;
}

module.exports = { queryInt };
