import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { api } from '../../services/api.js';
import { UNIFORMS_SOON, UNIFORMS_TEXT_MAX } from '../../lib/uniforms.js';
import UniformsAdmin from './UniformsAdmin.jsx';

const session = vi.hoisted(() => ({ user: { role: 'UNIFORMS' } }));
vi.mock('../../context/AuthContext.jsx', () => ({ useAuth: () => session }));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
HTMLDialogElement.prototype.showModal ??= function showModal() {};
HTMLDialogElement.prototype.close ??= function close() {};

const EMPTY = { enabled: false, text: '', updatedAt: null, updatedBy: null };
let root;
let box;
let stored;
let sent;
let fail;

beforeEach(() => {
  document.cookie = 'b11_csrf=prueba';
  session.user = { role: 'UNIFORMS' };
  stored = EMPTY;
  sent = [];
  fail = null;
  box = document.body.appendChild(document.createElement('div'));
  root = createRoot(box);
  api.defaults.adapter = async (config) => {
    if (config.method === 'put') {
      const body = JSON.parse(config.data);
      sent.push(body);
      if (fail) throw Object.assign(new Error('falló'), { response: { ...fail, headers: {}, config }, config });
      stored = { ...body, text: body.text.trim(), updatedAt: '2026-12-27T15:00:00Z', updatedBy: 'Encargado de uniformes' };
    }
    return { status: 200, data: stored, headers: {}, config };
  };
});
afterEach(() => {
  act(() => root.unmount());
  box.remove();
});

const show = () => act(async () => root.render(createElement(MemoryRouter, null, createElement(UniformsAdmin))));
const toggle = () => box.querySelector('[role=switch]');
const field = () => box.querySelector('textarea');
const preview = () => box.querySelector('section p').textContent;
const press = (el) => act(async () => el.click());
const save = () => press(box.querySelector('[type=submit]'));
const write = (text) =>
  act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(field(), text);
    field().dispatchEvent(new Event('input', { bubbles: true }));
  });

it('empieza deshabilitada, con palabras, y sin nada para guardar', async () => {
  await show();
  expect(toggle().getAttribute('aria-checked')).toBe('false');
  expect(toggle().textContent).toBe('Deshabilitada');
  expect(preview()).toBe(UNIFORMS_SOON);
  expect(box.textContent).toContain('Todavía nadie cambió esta sección.');
  await save();
  expect(sent).toEqual([]);
});

it('sin texto, ni con espacios, no se puede habilitar y lo explica en el campo', async () => {
  await show();
  await press(toggle());
  await write('   ');
  expect(box.querySelector('#uniformes-texto-error').textContent).toContain('Falta el texto');
  expect(field().getAttribute('aria-invalid')).toBe('true');
  expect(preview()).toBe(UNIFORMS_SOON);
  await save();
  expect(sent).toEqual([]);
  expect(document.activeElement).toBe(field());
});

it('el borrador no cambia lo que ven las familias; al habilitar, el HTML se ve como texto', async () => {
  const text = '<img src=x onerror=alert(1)>\nRemera';
  await show();
  await write(text);
  expect(preview()).toBe(UNIFORMS_SOON);
  expect(box.textContent).toContain('Tenés cambios sin guardar.');
  await press(toggle());
  expect(toggle().textContent).toBe('Habilitada');
  expect(preview()).toBe(text);
  expect(box.querySelector('img')).toBeNull();

  await save();
  expect(sent).toEqual([{ enabled: true, text }]);
  expect(box.textContent).toContain('Las familias ya ven tu texto.');
  expect(box.textContent).toContain('No hay cambios para guardar.');
  expect(box.textContent).toMatch(/Último cambio: 27 de diciembre de 2026.*, por Encargado de uniformes\./);
});

it('cuenta las letras y tiene límite', async () => {
  await show();
  await write('hola');
  expect(box.textContent).toContain(`4 de ${UNIFORMS_TEXT_MAX} letras`);
  expect(field().maxLength).toBe(UNIFORMS_TEXT_MAX);
});

it('si falla, lo dice y no borra lo escrito', async () => {
  await show();
  await write('hola');
  fail = { status: 400, data: { message: 'Datos de entrada inválidos.', errors: [{ field: 'text', message: 'Muy largo.' }] } };
  await save();
  expect(box.querySelector('.panel-aviso-error').textContent).toBe('Muy largo.');
  expect(field().value).toBe('hola');
  expect(box.textContent).toContain('Tenés cambios sin guardar.');
});

it('avisa antes de salir con cambios sin guardar', async () => {
  await show();
  await write('hola');
  const link = box.appendChild(document.createElement('a'));
  link.href = '/admin/otra';
  await press(link);
  expect(box.querySelector('dialog').textContent).toContain('¿Salir sin guardar?');
});

it('las pestañas de Personas son solo para el ADMIN', async () => {
  await show();
  expect(box.querySelector('nav')).toBeNull();
  act(() => root.unmount());
  root = createRoot(box);
  session.user = { role: 'ADMIN' };
  await show();
  expect(box.querySelector('nav a[href="/admin/uniformes"]').textContent).toBe('Uniformes');
});
