/**
 * Cuentas de la asistencia, sin React. `list` es lo que devuelve la API y `edits` sólo lo que se tocó
 * en la pantalla ({ id: true|false }): lo demás vale lo que esté guardado, o null si nadie lo marcó.
 */
export const markOf = (item, edits) => edits[item.id] ?? item.present;

/** Un toque: sin marcar o ausente pasa a presente, y presente pasa a ausente. */
export const toggle = (item, edits) => ({ ...edits, [item.id]: markOf(item, edits) !== true });

export function countMarks(list, edits) {
  const marks = list.items.map((item) => markOf(item, edits));
  return {
    present: marks.filter((m) => m === true).length,
    unmarked: marks.filter((m) => m === null).length,
    total: marks.length,
  };
}

/** Los que quedaron marcados distinto de lo guardado. */
export const changedItems = (list, edits) =>
  list.items.filter((item) => markOf(item, edits) !== item.present);

/**
 * Lo que se manda: la lista entera. Al tomarla, sin marcar va como ausente (la pantalla lo confirma antes).
 * Al corregirla, quien no tenía registro sigue sin tenerlo: no se le suma una ausencia falsa.
 */
export const toEntries = (list, edits) =>
  list.items.map((item) => ({ id: item.id, present: markOf(item, edits) ?? (list.taken ? null : false) }));

/** Después de guardar o de un conflicto, conserva sólo las marcas que siguen siendo distintas. */
export const pruneEdits = (list, edits) =>
  Object.fromEntries(changedItems(list, edits).map((item) => [item.id, edits[item.id]]));

/**
 * Respuesta 409. `saved`: lo guardado ya es lo que se mandó (el envío anterior llegó y se cortó la
 * respuesta). Si no, lo propio queda marcado encima de lo guardado, sin mandarse, para que la persona elija.
 */
export function resolveConflict({ list, edits, entries, current }) {
  const present = new Map(current.items.map((item) => [item.id, item.present]));
  const saved = current.taken && entries.every((e) => present.get(e.id) === e.present);
  return {
    saved,
    list: current,
    edits: pruneEdits(current, edits),
    byOther: current.version !== list.version,
    gone: list.items.filter((item) => !present.has(item.id)),
  };
}

/** Los sábados que se pueden elegir, del último hacia atrás. shortcut: un año; si hace falta corregir más viejo, subir `weeks`. */
export function saturdaysUntil(lastSaturday, weeks = 53) {
  const last = Date.parse(lastSaturday);
  return Array.from({ length: weeks }, (_, i) => new Date(last - i * 7 * 86400000).toISOString().slice(0, 10));
}

/** "YYYY-MM" corrido `by` meses. */
export function shiftMonth(month, by) {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
}

/** Sin sábados con lista no hay porcentaje: "—", nunca 0 %. */
export const percent = ({ present, total }) => (total ? `${Math.round((present / total) * 100)} %` : '—');

const CELLS = {
  present: { short: 'P', text: 'Presente' },
  absent: { short: 'A', text: 'Ausente' },
  noList: { short: '·', text: 'No se tomó lista' },
  notYet: { short: '—', text: 'Sin registro' },
};

/** La marca manda: quien cambió de etapa trae registros de sábados sin lista en la actual. */
export function historyCell(item, date, taken) {
  const mark = item.marks[date];
  if (mark === true) return CELLS.present;
  if (mark === false) return CELLS.absent;
  return taken.includes(date) ? CELLS.notYet : CELLS.noList;
}

const plain = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Busca por nombre y apellido, en cualquier orden y sin tildes. */
export function matchesName(person, query) {
  const name = plain(`${person.firstName} ${person.lastName}`);
  return plain(query).split(/\s+/).every((word) => name.includes(word));
}
