import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { LazyMotion, domAnimation } from 'framer-motion';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DeleteDialog } from '../components/admin/AdminUi.jsx';
import { FamilyForm } from '../components/family/FamilyForm.jsx';
import SkipLink from '../components/SkipLink.jsx';
import { PageBackgroundProvider } from '../context/PageBackgroundContext.jsx';
import { api } from '../services/api.js';
import AdminLayout from './AdminLayout.jsx';
import PublicLayout from './PublicLayout.jsx';

const session = vi.hoisted(() => ({ user: null }));
vi.mock('../context/AuthContext.jsx', () => ({ useAuth: () => ({ ...session, loading: false, logout: vi.fn() }) }));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
Element.prototype.scrollIntoView = () => {};
window.scrollTo = () => {};
HTMLDialogElement.prototype.showModal ??= function showModal() {};
HTMLDialogElement.prototype.close ??= function close() {};

let root;
let box;
const render = (element) => act(async () => root.render(element));
const page = (Layout, path) =>
  render(
    h(LazyMotion, { features: domAnimation },
      h(PageBackgroundProvider, null,
        h(MemoryRouter, { key: path, initialEntries: [path] },
          h(Routes, null, h(Route, { path: '*', element: h(Layout) }))))),
  );

beforeEach(() => {
  api.defaults.adapter = async (config) => ({ status: 200, data: { pending: 0 }, headers: {}, config });
  box = document.body.appendChild(document.createElement('div'));
  root = createRoot(box);
});
afterEach(async () => {
  await act(async () => root.unmount());
  box.remove();
});

describe('Saltar al contenido', () => {
  it.each([['el sitio', PublicLayout, '/'], ['el panel', AdminLayout, '/admin']])(
    'en %s es lo primero que recibe el foco y lleva al contenido sin tocar la dirección',
    async (_name, Layout, path) => {
      session.user = Layout === AdminLayout ? { role: 'ADMIN' } : null;
      await page(Layout, path);
      const first = box.querySelector('a[href], button, input');
      expect(first.textContent).toBe('Saltar al contenido');
      const before = window.location.href;
      await act(async () => first.click());
      expect(document.activeElement).toBe(box.querySelector('main'));
      expect(window.location.href).toBe(before);
    }
  );
});

it('Saltar al contenido no cierra el formulario abierto en Mi familia', async () => {
  const onCancel = vi.fn();
  const form = { dirty: false, busy: false, errors: {}, formProps: {} };
  await render(
    h(MemoryRouter, null, h(SkipLink), h('main', { id: 'contenido', tabIndex: -1 }, h(FamilyForm, { form, title: 'Agregar', saveLabel: 'Guardar', onCancel })))
  );
  await act(async () => box.firstElementChild.click());
  expect(onCancel).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(box.querySelector('main'));
});

describe('título de la pestaña en el panel', () => {
  it.each([
    ['ADMIN', '/admin', 'Inicio'],
    ['ADMIN', '/admin/verificar', 'Por verificar'],
    ['ADMIN', '/admin/registrados?ficha=x', 'Registrados'],
    ['ADMIN', '/admin/asistencia/', 'Asistencia'],
    ['EDITOR', '/admin/galeria-etapa', 'Fotos de etapa'],
    ['COORDINATOR', '/admin/chicos', 'Mis chicos'],
    ['UNIFORMS', '/admin/uniformes', 'Uniformes'],
  ])('%s en %s: %s', async (role, path, label) => {
    session.user = { role, stageSlug: role === 'COORDINATOR' ? 'soles' : null };
    await page(AdminLayout, path);
    expect(document.title).toContain(`${label}, Administración`);
  });
});

it('dos preguntas en la misma pantalla se anuncian cada una con su título', async () => {
  const ask = (title) => h(DeleteDialog, { key: title, target: { title, url: '/x' }, onClose: () => {} });
  await render([ask('Primera'), ask('Segunda')]);
  const titles = [...box.querySelectorAll('dialog')].map(
    (d) => document.getElementById(d.getAttribute('aria-labelledby')).textContent
  );
  expect(titles).toEqual(['Primera', 'Segunda']);
});
