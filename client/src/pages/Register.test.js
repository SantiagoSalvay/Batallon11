import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, useLocation } from 'react-router';
import { expect, it, vi } from 'vitest';
import { api } from '../services/api.js';
import Register from './Register.jsx';

vi.mock('../services/api.js', () => ({ api: { get: vi.fn(async () => ({ data: {} })), post: vi.fn() } }));
vi.mock('../components/GoogleButton.jsx', () => ({ default: () => null }));
vi.mock('../../../shared/legal.json', () => ({ default: { registroAbierto: true } }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

it('manda el registro con una sola casilla; si falla no pierde lo escrito y si sale bien va al ingreso', async () => {
  document.body.innerHTML = '<div id="root"></div>';
  let path;
  const Where = () => {
    path = useLocation().pathname;
    return null;
  };
  await act(async () =>
    createRoot(document.getElementById('root')).render(
      h(MemoryRouter, { initialEntries: ['/registro'] }, h(Register), h(Where))
    )
  );
  const values = {
    firstName: 'Ana',
    lastName: 'Prueba',
    dni: '30123456',
    birthDate: '1985-05-04',
    address: 'Calle Falsa 123',
    phone: '3515550000',
    email: 'ana@ejemplo.test',
    password: 'Clave-Inventada-77',
    passwordConfirm: 'Clave-Inventada-77',
  };
  await act(async () => {
    for (const [id, value] of Object.entries(values)) {
      const input = document.getElementById(id);
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    document.getElementById('acceptTerms').click();
  });
  expect(document.querySelectorAll('input[type=checkbox]')).toHaveLength(1);
  const submit = () => act(async () => document.querySelector('button.public-button-primary').click());

  api.post.mockRejectedValueOnce(new Error('sin conexión'));
  await submit();
  expect(document.querySelector('[role=alert]').textContent).toContain('conexión');
  expect(document.getElementById('dni').value).toBe('30123456');
  expect(path).toBe('/registro');

  api.post.mockResolvedValueOnce({ data: { callback: 'uno' } }).mockResolvedValueOnce({ data: { ok: true } });
  await submit();
  expect(api.post).toHaveBeenLastCalledWith('/auth/register', { ...values, acceptTerms: true, callback: 'uno' });
  expect(path).toBe('/iniciar-sesion');
});
