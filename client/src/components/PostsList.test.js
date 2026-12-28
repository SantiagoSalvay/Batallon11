import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it } from 'vitest';
import PostsList from './PostsList.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
const photo = (id) => ({ id, imageUrl: `/media/${id}.webp` });
const posts = [
  { id: '0b9c2f4e-6a1d-4c3b-9e57-1f2a3b4c5d6e', title: 'Con fotos', content: 'Texto', createdAt: '2026-11-02', images: [photo('a'), photo('b')] },
  { id: '7d1e8a90-2b3c-4d5e-8f60-a1b2c3d4e5f6', title: 'Sin fotos', content: 'Texto', createdAt: '2026-11-02', images: [] },
];
let root;
let box;
afterEach(() => {
  act(() => root.unmount());
  box.remove();
});

it('abre la publicación y pasa las fotos con botones con palabras, sin perder el foco', async () => {
  box = document.body.appendChild(document.createElement('div'));
  root = createRoot(box);
  await act(async () => root.render(h(MemoryRouter, null, h(PostsList, { posts, animate: false }))));
  // El visor se baja al abrir: con el módulo ya cargado alcanza con esperar un turno.
  await import('./ZoomableImage.jsx');
  await act(async () => {
    box.querySelector('[role=button]').click();
    await new Promise((resolve) => setTimeout(resolve, 50));
  });
  const dialog = () => box.querySelector('[role=dialog]');
  const button = (text) => [...dialog().querySelectorAll('button')].find((b) => b.textContent === text);
  expect(document.activeElement).toBe(button('Cerrar'));

  button('Siguiente').focus();
  await act(async () => button('Siguiente').click());
  expect(dialog().textContent).toContain('Foto 2 de 2');
  expect(dialog().querySelector('img').src).toContain('/media/b.webp');
  expect(document.activeElement).toBe(button('Siguiente'));
});
