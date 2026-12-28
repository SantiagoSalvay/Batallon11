import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { api } from '../../services/api.js';
import SheetCard from './SheetCard.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const connected = {
  connected: true,
  url: 'https://docs.google.com/spreadsheets/d/inventada',
  lastSyncAt: '2026-12-19T18:00:00Z',
  pending: 2,
  lastErrorAt: '2026-12-19T19:00:00Z',
};
let root;
let box;
let answers;

beforeEach(() => {
  document.cookie = 'b11_csrf=prueba';
  box = document.body.appendChild(document.createElement('div'));
  root = createRoot(box);
  api.defaults.adapter = async (config) => {
    const { status = 200, data } = await answers[config.method]();
    const response = { status, data, headers: {}, config };
    if (status >= 400) throw Object.assign(new Error('falló'), { response, config });
    return response;
  };
});
afterEach(() => {
  act(() => root.unmount());
  box.remove();
});

const show = () => act(async () => root.render(createElement(SheetCard)));
const press = () => act(async () => box.querySelector('button').click());

it('sin claves dice que no está conectada', async () => {
  answers = { get: () => ({ data: { connected: false, url: null, lastSyncAt: null, pending: 0, lastErrorAt: null } }) };
  await show();
  expect(box.textContent).toContain('Planilla sin conectar');
  expect(box.querySelector('button')).toBeNull();
});

it('al día no actualiza sola', async () => {
  let posts = 0;
  answers = { get: () => ({ data: { ...connected, pending: 0 } }), post: () => (posts++, { data: connected }) };
  await show();
  expect(posts).toBe(0);
  await press();
  expect(posts).toBe(1);
});

it('con pendientes se actualiza sola: enlace seguro, espera y resultado', async () => {
  let finish;
  answers = {
    get: () => ({ data: connected }),
    post: () => new Promise((resolve) => (finish = resolve)),
  };
  await show();
  expect(box.querySelector('a').rel).toBe('noopener noreferrer');
  expect(box.querySelector('button').textContent).toBe('Actualizando…');
  await act(async () => finish({ data: { ...connected, pending: 0, lastErrorAt: null } }));
  expect(box.textContent).toContain('La planilla quedó al día.');
  expect(box.textContent).toContain('No hay nada pendiente.');
});

it('si no alcanzó o hubo demasiados intentos, lo dice', async () => {
  answers = { get: () => ({ data: connected }), post: () => ({ data: { ...connected, pending: 1 } }) };
  await show();
  expect(box.textContent).toContain('El último intento falló');
  expect(box.querySelector('[role=alert]').textContent).toContain('Queda 1 hoja pendiente');
  answers.post = () => ({ status: 429, data: { message: 'Probá en unos minutos.' } });
  await press();
  expect(box.querySelector('[role=alert]').textContent).toBe('Probá en unos minutos.');
});
