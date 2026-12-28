import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { api } from '../../services/api.js';
import EventsAdmin from './EventsAdmin.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const ID = '0b9c2f4e-6a1d-4c3b-9e57-1f2a3b4c5d6e';
// jsdom no trae el diálogo nativo.
HTMLDialogElement.prototype.showModal ??= function showModal() { this.open = true; };
HTMLDialogElement.prototype.close ??= function close() { this.open = false; };
const events = [
  { id: '7d1e8a90-2b3c-4d5e-8f60-a1b2c3d4e5f6', title: 'Misa', description: 'Texto', date: '2027-03-06T12:00:00Z' },
  { id: ID, title: 'Campamento', description: 'Texto', date: '2027-01-10T12:00:00Z' },
];
let root;
let box;
let sent;

beforeEach(async () => {
  document.cookie = 'b11_csrf=prueba';
  sent = [];
  api.defaults.adapter = async (config) => {
    if (config.method !== 'get') sent.push([config.method, config.url]);
    return { status: 200, data: events, headers: {}, config };
  };
  box = document.body.appendChild(document.createElement('div'));
  root = createRoot(box);
  await act(async () => root.render(h(MemoryRouter, { initialEntries: [`/admin/eventos?editar=${ID}`] }, h(EventsAdmin))));
});
afterEach(() => {
  act(() => root.unmount());
  box.remove();
});

const button = (text) => [...box.querySelectorAll('button')].find((b) => b.textContent.trim() === text);
const title = () => box.querySelector('#event-title');

it('abre y guarda el evento de la dirección por su identificador de texto', async () => {
  expect(title().value).toBe('Campamento');
  await act(async () => box.querySelector('form').requestSubmit());
  expect(sent).toEqual([['put', `/events/${ID}`]]);
  expect(box.textContent).toContain('Listo, el evento ya está en la agenda del sitio.');
  expect(box.textContent).not.toContain(ID);
});

it('volver con cambios pregunta antes de perderlos; sin cambios, no', async () => {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  act(() => {
    set.call(title(), 'Otro nombre');
    title().dispatchEvent(new Event('input', { bubbles: true }));
  });
  await act(async () => button('Volver sin guardar').click());
  expect(box.querySelector('dialog').open).toBe(true);
  await act(async () => button('Seguir acá').click());
  expect(title().value).toBe('Otro nombre');
  await act(async () => button('Volver sin guardar').click());
  await act(async () => button('Sí, volver sin guardar').click());
  expect(title()).toBeNull();

  await act(async () => box.querySelector('[aria-label="Editar Misa"]').click());
  expect(title().value).toBe('Misa');
  await act(async () => button('Volver sin guardar').click());
  expect(title()).toBeNull();
});
