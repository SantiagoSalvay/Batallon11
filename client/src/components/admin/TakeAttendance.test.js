import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it } from 'vitest';
import { api } from '../../services/api.js';
import TakeAttendance from './TakeAttendance.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
// jsdom no trae el diálogo nativo.
HTMLDialogElement.prototype.showModal ??= function showModal() { this.open = true; };
HTMLDialogElement.prototype.close ??= function close() { this.open = false; };
const ANA = 'f3a1c5d2-9b7e-4a60-8c12-0d1e2f3a4b5c';
const LUZ = '1e2d3c4b-5a69-4788-9f01-a2b3c4d5e6f7';
const list = {
  date: '2026-12-26',
  lastSaturday: '2026-12-26',
  taken: false,
  version: 0,
  items: [
    { id: ANA, firstName: 'Ana', lastName: 'Prueba', age: 12, present: null },
    { id: LUZ, firstName: 'Luz', lastName: 'Prueba', age: 13, present: null },
  ],
};
let root;
let box;
afterEach(() => {
  act(() => root.unmount());
  box.remove();
});

it('marca, avisa quién queda ausente y manda los identificadores tal como llegaron', async () => {
  let body;
  document.cookie = 'b11_csrf=prueba';
  api.defaults.adapter = async (config) => {
    let data = list;
    if (config.method === 'put') {
      body = JSON.parse(config.data);
      const marks = Object.fromEntries(body.entries.map((e) => [e.id, e.present]));
      data = { ...list, taken: true, version: 1, items: list.items.map((i) => ({ ...i, present: marks[i.id] })) };
    }
    return { status: 200, data, headers: {}, config };
  };
  box = document.body.appendChild(document.createElement('div'));
  root = createRoot(box);
  await act(async () => root.render(h(TakeAttendance, { stageSlug: 'soles', guard: (run) => run(), onDirty: () => {} })));
  const button = (text) => [...box.querySelectorAll('button')].find((b) => b.textContent.includes(text));

  await act(async () => button('Ana').click());
  await act(async () => button('Guardar asistencia').click());
  expect(box.querySelector('dialog').textContent).toContain('Luz Prueba');
  await act(async () => button('Sí, guardar').click());

  expect(body.entries).toEqual([{ id: ANA, present: true }, { id: LUZ, present: false }]);
  expect(button('Ya está guardada')).toBeTruthy();
  expect(box.textContent).toContain('Lista guardada');
});
