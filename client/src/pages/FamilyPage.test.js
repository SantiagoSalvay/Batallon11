import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../services/api.js';
import { todayInCordoba } from '../lib/register.js';
import FamilyPage from './FamilyPage.jsx';

vi.mock('../services/api.js', () => ({
  api: { interceptors: { request: { use: vi.fn() } }, get: vi.fn(), put: vi.fn(), post: vi.fn(), delete: vi.fn() },
  asset: (path) => path,
}));
const refresh = vi.fn();
vi.mock('../context/AuthContext.jsx', () => ({ useAuth: () => ({ user: { id: 1 }, refresh }) }));
const legal = vi.hoisted(() => ({ registroAbierto: true }));
vi.mock('../../../shared/legal.json', () => ({ default: legal }));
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
  canAdd: true,
};
const identity = { status: 'VERIFICADA', method: 'FOTO', reason: null, submittedAt: null, expiresAt: null, decidedAt: null };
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
  approved: true,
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

let sessionUser;
async function render(family) {
  api.get.mockImplementation(async (url) => {
    if (url === '/family') return { data: { identity, ...family } };
    return { data: url === '/auth/me' ? { user: { id: sessionUser } } : {} };
  });
  await act(async () => root.render(h(MemoryRouter, { initialEntries: ['/mi-familia'] }, h(FamilyPage))));
}

beforeEach(() => {
  vi.clearAllMocks();
  sessionUser = 1;
  legal.registroAbierto = true;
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

it('quien entró con Google carga sus datos antes de anotar al primer hijo', async () => {
  const empty = { lastName: '', dni: '', birthDate: '', address: '', phone: '' };
  const fresh = { ...account, ...empty, googleLinked: true, needsData: true, canAdd: false };
  const missing = { ...identity, status: 'FALTA' };
  await render({ account: fresh, identity: missing, members: [], maxMembers: 10 });
  expect(document.body.textContent).toContain('Ya entraste');
  expect(document.body.textContent).not.toContain('Subir la foto de mi DNI');
  await click(button('Agregar hijo o hija'));
  const values = { lastName: 'Prueba', dni: '30123456', birthDate: '1985-05-04', address: 'Calle Falsa 123', phone: '3515550000' };
  for (const [id, value] of Object.entries(values)) await type(id, value);
  await submit();
  expect(api.post).not.toHaveBeenCalled();
  await click(byId('acceptTerms'));
  api.post.mockResolvedValueOnce({
    data: { account: { ...account, canAdd: false }, identity: missing, members: [], maxMembers: 10 },
  });
  await submit();
  expect(api.post).toHaveBeenCalledWith('/family/account', { firstName: 'Ana', ...values, acceptTerms: true });
  expect(document.body.textContent).toContain('paso 2 de 3');
  expect(button('Subir la foto de mi DNI')).toBeDefined();
});

it('una cuenta vieja de un menor no puede anotar a nadie', async () => {
  await render({ account: { ...account, canEnroll: false, canAdd: false }, members: [], maxMembers: 10 });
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

describe('verificación con la foto del DNI', () => {
  const pending = { ...identity, status: 'FALTA', method: null };
  const without = { account: { ...account, canAdd: false }, identity: pending, members: [], maxMembers: 10 };
  const sent = { ...identity, status: 'EN_REVISION', submittedAt: '2026-06-15T12:00:00Z' };
  afterEach(() => vi.unstubAllGlobals());

  const pick = (file) =>
    act(async () => {
      Object.defineProperty(byId('photo'), 'files', { value: [file], configurable: true });
      byId('photo').dispatchEvent(new Event('change', { bubbles: true }));
    });

  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:dni');
    URL.revokeObjectURL = vi.fn();
    // jsdom no decodifica imágenes.
    vi.stubGlobal('Image', class {
      naturalWidth = 3000;
      naturalHeight = 2000;
      decode = async () => {};
    });
  });

  it('no manda nada sin foto o sin permiso; al enviarla se habilita agregar y se libera la vista previa', async () => {
    await render(without);
    expect(button('Agregar hijo o hija')).toBeUndefined();
    await click(button('Subir la foto de mi DNI'));
    expect(byId('consent').checked).toBe(false);
    await submit();
    expect(byId('photo-error')).not.toBeNull();
    await pick(new File(['x'], 'nombre real.jpg', { type: 'image/jpeg' }));
    expect(document.querySelector('figure img').getAttribute('src')).toBe('blob:dni');
    await submit();
    expect(api.post).not.toHaveBeenCalled();

    await click(byId('consent'));
    api.post.mockResolvedValueOnce({ data: { identity: sent } });
    await submit();
    const [url, body] = api.post.mock.calls[0];
    expect(url).toBe('/identity/photo');
    expect([body.get('photo').name, body.get('consent')]).toEqual(['dni', 'true']);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:dni');
    expect(document.body.textContent).toContain('En revisión');
    expect(button('Agregar hijo o hija')).toBeDefined();
  });

  it('mostrarlo en persona también habilita agregar', async () => {
    await render(without);
    await click(button('Prefiero mostrarlo en persona'));
    api.post.mockResolvedValueOnce({ data: { identity: { ...sent, method: 'EN_PERSONA' } } });
    await click(button('Sí, en persona'));
    expect(api.post).toHaveBeenCalledWith('/identity/in-person', {});
    expect(button('Agregar hijo o hija')).toBeDefined();
  });

  it('dice el motivo cuando hace falta otra foto, y que a los chicos todavía no los ven', async () => {
    const other = { ...identity, status: 'OTRA_FOTO', reason: 'REFLEJOS' };
    await render({ ...without, identity: other, members: [{ ...lola, approved: false }] });
    expect(document.body.textContent).toContain('Necesitamos otra foto');
    expect(document.body.textContent).toContain('reflejos');
    expect(document.body.textContent).toContain('Los coordinadores todavía no lo ven');
  });
});

it('con el registro cerrado no ofrece agregar, salud ni verificación', async () => {
  legal.registroAbierto = false;
  await render({ account, members: [lola], maxMembers: 10 });
  expect(document.body.textContent).toContain('El registro todavía no está abierto');
  for (const text of ['Agregar hijo', 'Completar la ficha', 'Subir la foto', 'en persona', 'Autorizar fotos']) {
    expect(button(text)).toBeUndefined();
  }
  expect(button('Dar de baja')).toBeDefined();
});

it('después de anotar a alguien sigue con su ficha de salud', async () => {
  await render({ account, members: [], maxMembers: 10 });
  await click(button('Anotarme a mí'));
  api.post.mockResolvedValueOnce({ data: { ...lola, isSelf: true } });
  await submit();
  expect(document.querySelector('form h2').textContent).toBe('Ficha de salud de Lola');
});

describe('formulario abierto', () => {
  const openEdit = async () => {
    await render({ account, members: [lola], maxMembers: 10 });
    await click(button('Corregir datos'));
    await type('firstName', 'Lola María');
  };

  it('si en otra pestaña entró otra cuenta, no manda nada', async () => {
    await openEdit();
    sessionUser = 2;
    await submit();
    expect(api.put).not.toHaveBeenCalled();
    expect(document.querySelector('form [role=alert]').textContent).toContain('otra cuenta');
    expect(byId('firstName').value).toBe('Lola María');
  });

  it('avisa antes de perder lo escrito', async () => {
    await openEdit();
    await click(button('Volver sin guardar'));
    expect(byId('firstName')).not.toBeNull();
    expect(document.querySelector('dialog').textContent).toContain('¿Salir sin guardar?');
    await click(button('Seguir acá'));
    expect(byId('firstName').value).toBe('Lola María');
    await click(button('Volver sin guardar'));
    await click([...document.querySelectorAll('dialog button')].find((b) => b.textContent === 'Salir sin guardar'));
    expect(byId('firstName')).toBeNull();
  });
});
