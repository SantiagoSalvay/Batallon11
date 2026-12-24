import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { api } from '../services/api.js';
import { todayInCordoba } from '../lib/register.js';
import FamilyPage from './FamilyPage.jsx';

vi.mock('../services/api.js', () => ({
  api: { get: vi.fn(), put: vi.fn(), post: vi.fn(), delete: vi.fn() },
  asset: (path) => path,
}));
const refresh = vi.fn();
vi.mock('../context/AuthContext.jsx', () => ({ useAuth: () => ({ refresh }) }));
vi.mock('../components/GoogleButton.jsx', () => ({ default: () => null }));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.IntersectionObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
Element.prototype.scrollIntoView = () => {};
HTMLDialogElement.prototype.showModal ??= function showModal() {};
HTMLDialogElement.prototype.close ??= function close() {};

const account = {
  firstName: 'Ana',
  lastName: 'Prueba',
  email: 'ana@ejemplo.test',
  dni: '30123456',
  birthDate: '1985-05-04',
  address: 'Calle Falsa 123',
  phone: '3515550000',
  googleLinked: false,
  canEnroll: true,
};
const lola = {
  id: 7,
  isSelf: false,
  relationship: 'MADRE',
  firstName: 'Lola',
  lastName: 'Prueba',
  dni: '50123456',
  birthDate: '2017-01-01',
  age: 9,
  stageSlug: 'horneros-pichones',
  emergency: null,
  photoConsentAt: null,
  photoConsentRevokedAt: null,
  deactivatedAt: null,
  health: null,
  healthUpdatedAt: null,
  healthConsentAt: null,
};

let root;
const button = (text) => [...document.querySelectorAll('button')].find((b) => b.textContent.includes(text));
const click = (el) => act(async () => el.click());
const submit = () => click(document.querySelector('form button:not([type])'));
const byId = (id) => document.getElementById(id);
const choose = (question, value) =>
  click(document.querySelector(`input[name="health.${question}.answer"][value="${value}"]`));
const type = (id, value) =>
  act(async () => {
    const el = byId(id);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });

async function render(family) {
  api.get.mockImplementation(async (url) => ({ data: url === '/family' ? family : {} }));
  await act(async () => root.render(h(MemoryRouter, { initialEntries: ['/mi-familia'] }, h(FamilyPage))));
}

beforeEach(() => {
  vi.clearAllMocks();
  document.body.innerHTML = '<div id="root"></div>';
  root = createRoot(byId('root'));
});
afterEach(() => act(() => root.unmount()));

it('la ficha de salud no se manda sin las cuatro respuestas ni sin el consentimiento', async () => {
  await render({ account, members: [lola], maxMembers: 10 });
  await click(button('Completar la ficha'));
  expect(document.querySelectorAll('input:checked')).toHaveLength(0);

  await submit();
  expect(api.put).not.toHaveBeenCalled();
  expect(document.activeElement.name).toBe('health.allergies.answer');

  await choose('allergies', 'YES');
  await type('health.allergies.detail', 'Maní');
  for (const question of ['conditions', 'medication', 'diet']) await choose(question, 'NO');
  await submit();
  expect(api.put).not.toHaveBeenCalled();
  expect(document.activeElement.id).toBe('consent');

  await click(byId('consent'));
  api.put.mockRejectedValueOnce(new Error('sin conexión'));
  await submit();
  expect(byId('health.allergies.detail').value).toBe('Maní');
  expect(document.querySelector('form [role=alert]').textContent).toContain('No hay conexión');

  api.put.mockImplementationOnce(async (url, body) => ({
    data: { ...lola, health: body.health, healthUpdatedAt: '2026-06-15T12:00:00Z' },
  }));
  await submit();
  const [url, body] = api.put.mock.calls[1];
  expect(url).toBe('/family/members/7/health');
  expect(body.consent).toBe(true);
  expect(body.health.allergies).toEqual({ answer: 'YES', detail: 'Maní' });
  expect(document.body.textContent).toContain('Guardamos la ficha de salud de Lola.');
  expect(button('Completar la ficha')).toBeUndefined();
});

it('muestra la etapa apenas se carga la fecha', async () => {
  await render({ account, members: [], maxMembers: 10 });
  await click(button('Agregar hijo o hija'));
  const today = todayInCordoba();
  // 1 de enero: ya cumplió años cualquiera sea el día en que corre el test.
  await type('birthDate', `${today.slice(0, 4) - 10}-01-01`);
  expect(document.body.textContent).toContain('Le corresponde la etapa Caminantes y Chispistas.');
  await type('birthDate', `${today.slice(0, 4) - 5}-01-01`);
  expect(document.body.textContent).toContain('el batallón se va a contactar con vos');
});

it('una cuenta vieja de un menor no puede anotar a nadie', async () => {
  await render({ account: { ...account, canEnroll: false }, members: [], maxMembers: 10 });
  expect(document.body.textContent).toContain('menor de 18 años');
  expect(button('Agregar hijo o hija')).toBeUndefined();
  expect(button('Anotarme a mí')).toBeUndefined();
  expect(button('Corregir mis datos')).toBeUndefined();
});

it('con el cupo lleno solo se puede volver a anotar a quien está de baja', async () => {
  const members = Array.from({ length: 10 }, (_, i) => ({ ...lola, id: i + 1 }));
  await render({ account, members, maxMembers: 10 });
  expect(button('Agregar hijo o hija')).toBeUndefined();
  act(() => root.unmount());
  root = createRoot(byId('root'));
  members[9] = { ...lola, id: 10, deactivatedAt: '2026-06-15T12:00:00Z' };
  await render({ account, members, maxMembers: 10 });
  expect(button('Agregar hijo o hija')).toBeDefined();
});

it('una ficha que no se pudo leer no se confunde con una que falta', async () => {
  await render({ account, members: [{ ...lola, healthUpdatedAt: '2026-06-15T12:00:00Z' }], maxMembers: 10 });
  expect(document.body.textContent).toContain('No pudimos leer la ficha de salud');
  expect(document.body.textContent).not.toContain('Falta la ficha de salud');
});

it('en una persona de baja solo se pueden retirar los permisos vigentes', async () => {
  const gone = { ...lola, deactivatedAt: '2026-06-15T12:00:00Z' };
  const granted = { ...gone, photoConsentAt: '2026-06-01T12:00:00Z', healthUpdatedAt: '2026-06-01T12:00:00Z' };
  await render({ account, members: [granted, { ...gone, id: 8, firstName: 'Beto' }], maxMembers: 10 });
  expect(button('Corregir datos')).toBeUndefined();
  expect(button('Retirar el permiso y borrar su ficha de salud').textContent).toContain('Lola');

  api.put.mockResolvedValueOnce({ data: { ...granted, photoConsentRevokedAt: '2026-06-16T12:00:00Z' } });
  await click(button('Retirar la autorización'));
  expect(api.put).toHaveBeenCalledWith('/family/members/7/photo-consent', { granted: false });
  expect(document.body.textContent).toContain('Retiraste la autorización de fotos de Lola.');
  expect(button('Retirar la autorización')).toBeUndefined();
  expect(button('Autorizar fotos')).toBeUndefined();
});
