import { describe, expect, it } from 'vitest';
import {
  changedItems,
  countMarks,
  historyCell,
  matchesName,
  percent,
  pruneEdits,
  resolveConflict,
  saturdaysUntil,
  shiftMonth,
  toEntries,
  toggle,
} from './attendance.js';

// Los identificadores son texto opaco: acá, letras; en TakeAttendance.test.js, UUID.
const make = (marks, extra) => ({
  taken: false,
  version: 0,
  items: Object.entries(marks).map(([id, present]) => ({ id, firstName: id, lastName: 'Prueba', present })),
  ...extra,
});

describe('marcas y contador', () => {
  it('una lista sin tomar empieza sin marcar, no con todos ausentes', () => {
    const list = make({ a: null, b: null });
    expect(countMarks(list, {})).toEqual({ present: 0, unmarked: 2, total: 2 });
    expect(changedItems(list, {})).toEqual([]);
  });

  it('un toque marca presente y otro, ausente', () => {
    const list = make({ a: null, b: null });
    let edits = toggle(list.items[0], {});
    expect(countMarks(list, edits)).toEqual({ present: 1, unmarked: 1, total: 2 });
    edits = toggle(list.items[0], edits);
    expect(edits).toEqual({ a: false });
    expect(changedItems(list, edits)).toHaveLength(1);
  });

  it('volver a la marca guardada no cuenta como cambio', () => {
    const list = make({ a: true }, { taken: true, version: 1 });
    const edits = toggle(list.items[0], toggle(list.items[0], {}));
    expect(changedItems(list, edits)).toEqual([]);
  });

  it('manda la lista entera y conserva lo que se tocó mientras guardaba', () => {
    const list = make({ a: null, b: null });
    expect(toEntries(list, { a: true })).toEqual([
      { id: 'a', present: true },
      { id: 'b', present: false },
    ]);
    const saved = make({ a: true, b: false }, { taken: true, version: 1 });
    expect(pruneEdits(saved, { a: true, b: true })).toEqual({ b: true });
  });
});

it('al corregir, quien no tenía registro no pasa a ausente', () => {
  const list = make({ a: true, b: null }, { taken: true, version: 2 });
  expect(toEntries(list, { a: false })).toEqual([
    { id: 'a', present: false },
    { id: 'b', present: null },
  ]);
});

describe('conflicto y reintento', () => {
  const list = make({ a: null, b: null });
  const edits = { a: true };
  const entries = toEntries(list, edits);

  it('si lo guardado ya es lo que se mandó, está guardado', () => {
    const current = make({ a: true, b: false }, { taken: true, version: 1 });
    expect(resolveConflict({ list, edits, entries, current })).toMatchObject({ saved: true, edits: {} });
  });

  it('si otra persona marcó distinto, no pisa: conserva lo propio como cambio', () => {
    const current = make({ a: false, b: true }, { taken: true, version: 1 });
    const result = resolveConflict({ list, edits, entries, current });
    expect(result).toMatchObject({ saved: false, byOther: true, edits: { a: true } });
    // Al que no toqué le queda lo que guardó la otra persona.
    expect(toEntries(result.list, result.edits)).toEqual([
      { id: 'a', present: true },
      { id: 'b', present: true },
    ]);
  });

  it('si alguien salió de la lista, lo informa y no lo vuelve a mandar', () => {
    const current = make({ b: null });
    const result = resolveConflict({ list, edits, entries, current });
    expect(result).toMatchObject({ saved: false, byOther: false, edits: {} });
    expect(result.gone.map((i) => i.id)).toEqual(['a']);
  });
});

describe('historial', () => {
  it('sin total no hay porcentaje', () => {
    expect(percent({ present: 0, total: 0 })).toBe('—');
    expect(percent({ present: 0, total: 2 })).toBe('0 %');
    expect(percent({ present: 2, total: 3 })).toBe('67 %');
  });

  it('distingue ausente, sin lista y sin registro', () => {
    const item = { marks: { '2026-12-05': false, '2026-12-19': true } };
    const taken = ['2026-12-05', '2026-12-26'];
    const text = (date) => historyCell(item, date, taken).text;
    expect(text('2026-12-05')).toBe('Ausente');
    expect(text('2026-12-12')).toBe('No se tomó lista');
    expect(text('2026-12-19')).toBe('Presente');
    expect(text('2026-12-26')).toBe('Sin registro');
  });
});

it('sábados, meses y búsqueda', () => {
  expect(saturdaysUntil('2026-01-03', 2)).toEqual(['2026-01-03', '2025-12-27']);
  expect(shiftMonth('2026-01', -1)).toBe('2025-12');
  expect(shiftMonth('2026-12', 1)).toBe('2027-01');
  expect(matchesName({ firstName: 'Ñandú', lastName: 'Gómez' }, 'gomez nandu')).toBe(true);
  expect(matchesName({ firstName: 'Ana', lastName: 'Paz' }, 'luz')).toBe(false);
});
