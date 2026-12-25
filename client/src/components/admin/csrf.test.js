import { beforeEach, expect, it } from 'vitest';
import { api } from '../../services/api.js';
import './csrf.js';

let sent;
beforeEach(() => {
  document.cookie = 'b11_csrf=; max-age=0';
  sent = [];
  api.defaults.adapter = async (config) => {
    sent.push([config.method, config.url, config.headers['X-CSRF-Token']]);
    if (config.url === '/auth/prepare') document.cookie = 'b11_csrf=nuevo';
    return { status: 200, data: {}, headers: {}, config };
  };
});

it('si venció la cookie, pide otra antes de escribir y la manda', async () => {
  await api.put('/attendance', {});
  expect(sent.map(([, url]) => url)).toEqual(['/auth/prepare', '/attendance']);
  expect(sent[1][2]).toBe('nuevo');
});

it('con la cookie vigente, o al leer, no agrega pedidos', async () => {
  await api.get('/attendance');
  document.cookie = 'b11_csrf=vigente';
  await api.delete('/children/1');
  expect(sent.map(([, url]) => url)).toEqual(['/attendance', '/children/1']);
});
