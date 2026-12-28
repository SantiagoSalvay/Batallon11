import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { api } from '../services/api.js';
import GoogleButton from './GoogleButton.jsx';

vi.mock('../services/api.js', () => ({ api: { get: vi.fn(), post: vi.fn() } }));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const ADA = 1;
const BETO = 2;
let root;
let session;

async function press(props) {
  await act(async () => root.render(h(GoogleButton, props)));
  await act(async () => document.querySelector('button').click());
}
const alert = () => document.querySelector('[role="alert"]').textContent;

beforeEach(() => {
  vi.clearAllMocks();
  session = ADA;
  api.get.mockImplementation(async (url) => ({
    data: url === '/auth/me' ? { user: { id: session } } : { enabled: true },
  }));
  // El destino real no importa: jsdom no navega.
  api.post.mockResolvedValue({ data: { url: '#google' } });
  document.body.innerHTML = '<div id="root"></div>';
  root = createRoot(document.getElementById('root'));
});
afterEach(() => act(() => root.unmount()));

it('vincular: si en otra pestaña entró otra cuenta, no envía nada y lo explica', async () => {
  session = BETO;
  await press({ intent: 'link', userId: ADA });
  expect(api.post).not.toHaveBeenCalled();
  expect(alert()).toContain('En otra pestaña se abrió otra cuenta');
});

it('vincular: con la misma cuenta sigue a Google', async () => {
  await press({ intent: 'link', userId: ADA });
  expect(api.post).toHaveBeenCalledWith('/auth/google/start', { intent: 'link' });
  expect(window.location.hash).toBe('#google');
});

it('ingresar: no pregunta por la sesión', async () => {
  await press({ intent: 'login', callback: 'uno' });
  expect(api.post).toHaveBeenCalledWith('/auth/google/start', { intent: 'login', callback: 'uno' });
  expect(api.get).not.toHaveBeenCalledWith('/auth/me');
});
