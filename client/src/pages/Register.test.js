import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, useLocation } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { api } from '../services/api.js';
import Register from './Register.jsx';

vi.mock('../services/api.js', () => ({ api: { get: vi.fn(), post: vi.fn() } }));
const refresh = vi.fn();
vi.mock('../context/AuthContext.jsx', () => ({ useAuth: () => ({ refresh }) }));
vi.mock('../components/GoogleButton.jsx', () => ({ default: () => 'botón de Google' }));
vi.mock('../../../shared/legal.json', () => ({ default: { registroAbierto: true } }));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const byId = (id) => document.getElementById(id);
const alert = () => document.querySelector('form > [role=alert]');
const submit = () => act(async () => document.querySelector('button.public-button-primary').click());
const fail = (status, message) => Object.assign(new Error(), { response: { status, data: { message } } });
let root;
let path;
function Where() {
  path = useLocation().pathname;
  return null;
}

async function render(pending) {
  api.get.mockImplementation((url) => (url === '/auth/google/pending' ? pending() : Promise.resolve({ data: {} })));
  await act(async () =>
    root.render(h(MemoryRouter, { initialEntries: ['/registro?google=1'] }, h(Register), h(Where)))
  );
}
async function fill() {
  const values = { dni: '30123456', birthDate: '1985-05-04', address: 'Calle Falsa 123', phone: '3515550000' };
  await act(async () => {
    for (const [id, value] of Object.entries(values)) {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(byId(id), value);
      byId(id).dispatchEvent(new Event('input', { bubbles: true }));
    }
    byId('acceptTerms').click();
    byId('consent').click();
  });
}
const ana = async () => ({ data: { email: 'ana@ejemplo.test', firstName: 'Ana', lastName: 'Prueba' } });

beforeEach(() => {
  vi.clearAllMocks();
  document.body.innerHTML = '<div id="root"></div>';
  root = createRoot(byId('root'));
});
afterEach(() => act(() => root.unmount()));

it('con Google no pide email ni contraseña, y termina en "Mi familia" con la sesión renovada', async () => {
  await render(ana);
  expect(document.body.textContent).toContain('ana@ejemplo.test');
  expect(byId('firstName').value).toBe('Ana');
  expect(byId('email')).toBeNull();
  expect(byId('password')).toBeNull();
  await fill();
  api.post.mockResolvedValueOnce({ data: { ok: true } });
  await submit();
  const [url, body] = api.post.mock.calls[0];
  expect(url).toBe('/auth/register/google');
  expect(Object.keys(body).sort()).toEqual(
    ['acceptTerms', 'address', 'birthDate', 'consent', 'dni', 'firstName', 'lastName', 'phone']
  );
  expect(refresh).toHaveBeenCalled();
  expect(path).toBe('/mi-familia');
});

it('si los datos de Google vencen al enviar, se puede seguir con email sin perder lo escrito', async () => {
  await render(ana);
  await fill();
  api.post.mockRejectedValueOnce(fail(410));
  await submit();
  expect(alert().textContent).toContain('vencieron');
  expect(byId('dni').value).toBe('30123456');
  expect(byId('email')).not.toBeNull();
});

it('si ya hay una cuenta, ofrece iniciar sesión', async () => {
  await render(ana);
  await fill();
  api.post.mockRejectedValueOnce(fail(409, 'Ya hay una cuenta.'));
  await submit();
  expect(alert().textContent).toContain('Ya hay una cuenta.');
  expect(alert().querySelector('a').getAttribute('href')).toBe('/iniciar-sesion');
});

it('sin datos pendientes avisa y deja empezar de nuevo', async () => {
  await render(() => Promise.reject(fail(404)));
  expect(document.querySelector('[role=status]').textContent).toContain('Empezá de nuevo');
  expect(document.body.textContent).toContain('botón de Google');
  expect(byId('email')).not.toBeNull();
});
