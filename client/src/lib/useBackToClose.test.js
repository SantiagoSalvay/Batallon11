import { act, createElement as h, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DniPhoto from '../components/admin/DniPhoto.jsx';
import Gallery from '../components/Gallery.jsx';
import PostsList from '../components/PostsList.jsx';
import '../components/ZoomableImage.jsx';
import { api } from '../services/api.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
// jsdom no trae el diálogo nativo: cerrar avisa con `close`, como en el navegador.
HTMLDialogElement.prototype.showModal ??= function showModal() { this.open = true; };
HTMLDialogElement.prototype.close ??= function close() {
  this.open = false;
  this.dispatchEvent(new Event('close'));
};
URL.createObjectURL = () => 'blob:prueba';
URL.revokeObjectURL = () => {};

const image = { id: '0b9c2f4e-6a1d-4c3b-9e57-1f2a3b4c5d6e', imageUrl: '/media/a.webp', caption: 'Campamento' };
const post = { id: '7d1e8a90-2b3c-4d5e-8f60-a1b2c3d4e5f6', title: 'Aviso', content: 'Texto', createdAt: '2026-11-02', images: [] };
const VIEWERS = [
  ['la foto de la galería', () => h(Gallery, { images: [image], animate: false }), '#galeria button'],
  ['la publicación', () => h(PostsList, { posts: [post], animate: false }), '[role=button]'],
  ['la foto del DNI', () => h(DniPhoto, { userId: image.id, name: 'Marta', onReady: () => {} }), 'button'],
];

let root;
let box;
// jsdom recorre el historial en otra tarea, y act dibuja recién al terminar: hace falta un segundo turno.
const wait = () => act(() => new Promise((resolve) => setTimeout(resolve, 60)));
const settle = async (run) => {
  await act(async () => run());
  await wait();
  await wait();
};
const viewer = () => box.querySelector('[role=dialog], dialog');
const gone = () => vi.waitFor(() => expect(viewer()).toBeNull()); // Se va con una animación.
const close = () => [...viewer().querySelectorAll('button')].find((b) => b.textContent.includes('Cerrar')).click();

beforeEach(() => {
  api.defaults.adapter = async (config) => ({ status: 200, data: new Blob(['x']), headers: {}, config });
  window.history.pushState(null, '', '/anterior');
  window.history.pushState(null, '', '/pagina');
  box = document.body.appendChild(document.createElement('div'));
  root = createRoot(box);
});
afterEach(async () => {
  await settle(() => root.unmount());
  box.remove();
});

describe.each(VIEWERS)('%s', (_name, element, openerSelector) => {
  const start = async () => {
    await settle(() => root.render(h(StrictMode, null, h(BrowserRouter, null, element()))));
    const opener = box.querySelector(openerSelector);
    opener.focus();
    await settle(() => opener.click());
    expect(viewer()).not.toBeNull();
    return opener;
  };

  it('Atrás la cierra sin salir de la página, y Adelante no la reabre', async () => {
    const opener = await start();
    await settle(() => window.history.back());
    await gone();
    expect(window.location.pathname).toBe('/pagina');
    expect(document.activeElement).toBe(opener);

    await settle(() => window.history.forward());
    expect(viewer()).toBeNull();
    expect(window.location.pathname).toBe('/pagina');
    // Desde esa entrada sobrante, abrir y volver sigue andando.
    await settle(() => opener.click());
    await settle(() => window.history.back());
    await gone();
    expect(window.location.pathname).toBe('/pagina');
  });

  it('cerrarla con el botón no deja una entrada de más', async () => {
    const opener = await start();
    await settle(close);
    await gone();
    expect(document.activeElement).toBe(opener);
    expect(window.location.pathname).toBe('/pagina');
    await settle(() => window.history.back());
    expect(window.location.pathname).toBe('/anterior');
  });
});
