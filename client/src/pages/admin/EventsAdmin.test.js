import { act, createElement as h, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { api } from '../../services/api.js';
import EventsAdmin from './EventsAdmin.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const LIST = '/admin/eventos';
const ID = '0b9c2f4e-6a1d-4c3b-9e57-1f2a3b4c5d6e';
// jsdom no trae el diálogo nativo: cerrar avisa con `close`, como en el navegador.
HTMLDialogElement.prototype.showModal ??= function showModal() { this.open = true; };
HTMLDialogElement.prototype.close ??= function close() {
  if (!this.open) return;
  this.open = false;
  this.dispatchEvent(new Event('close'));
};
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
  window.history.pushState(null, '', LIST);
  window.history.pushState(null, '', `${LIST}?editar=${ID}`);
  await act(async () => root.render(h(StrictMode, null, h(BrowserRouter, null, h(EventsAdmin)))));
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

const back = () =>
  act(async () => {
    window.history.back();
    await new Promise((resolve) => setTimeout(resolve, 80));
  });
// jsdom recorre el historial en otra tarea.
const press = (text) =>
  act(async () => {
    button(text).click();
    await new Promise((resolve) => setTimeout(resolve, 80));
  });
const write = (value) =>
  act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(title(), value);
    title().dispatchEvent(new Event('input', { bubbles: true }));
  });
const dialog = () => box.querySelector('dialog');
const openMisa = () => act(async () => box.querySelector('[aria-label="Editar Misa"]').click());

describe('salir del formulario', () => {
  // Lista y, encima, el formulario: como llega quien toca "Editar".
  beforeEach(async () => {
    await press('Volver sin guardar');
    await openMisa();
    expect(title().value).toBe('Misa');
  });

  it('sin cambios, Atrás vuelve a la lista sin preguntar', async () => {
    await back();
    expect(title()).toBeNull();
  });

  it('con cambios, Atrás pregunta: seguir conserva lo escrito y salir vuelve a la lista', async () => {
    await write('Otro nombre');
    await back();
    expect(dialog().open).toBe(true);
    await press('Seguir acá');
    expect(title().value).toBe('Otro nombre');
    // Vuelve a preguntar todas las veces que haga falta.
    await back();
    expect(dialog().open).toBe(true);
    await press('Salir sin guardar');
    expect(title()).toBeNull();
    expect(window.location.pathname + window.location.search).toBe(LIST);
  });

  it('el botón también pregunta, y después Atrás no reabre el formulario', async () => {
    await write('Otro nombre');
    await press('Volver sin guardar');
    expect(dialog().open).toBe(true);
    await press('Salir sin guardar');
    expect(title()).toBeNull();
    await back();
    expect(title()).toBeNull();
  });

  it('después de guardar, Atrás no reabre el formulario', async () => {
    await write('Otro nombre');
    await press('Guardar cambios');
    expect(sent).toHaveLength(1);
    expect(title()).toBeNull();
    expect(box.textContent).toContain('Listo, el evento');
    await back();
    expect(title()).toBeNull();
  });
});
