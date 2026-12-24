import { AxiosError } from 'axios';
import { beforeEach, describe, expect, it } from 'vitest';
import { api, markSession, mayHaveSession } from './api.js';

let requests;
let refreshStatus;
let session;

beforeEach(() => {
  requests = [];
  refreshStatus = 200;
  session = false;
  localStorage.clear();
  window.history.pushState({}, '', '/');
  api.defaults.adapter = async (config) => {
    requests.push(config);
    await new Promise((r) => setTimeout(r));
    const isRefresh = config.url === '/auth/refresh';
    if (isRefresh && refreshStatus === 200) session = true;
    let status = session ? 200 : 401;
    if (isRefresh) status = refreshStatus;
    else if (session && config.url === '/bad') status = 400;
    const response = { status, data: { url: config.url }, headers: {}, config };
    if (status >= 400) throw new AxiosError('x', null, config, null, response);
    return response;
  };
});

const count = (url) => requests.filter((r) => r.url === url).length;

describe('renovación de sesión', () => {
  it('varios 401 a la vez comparten un solo refresh', async () => {
    const res = await Promise.all([api.get('/a'), api.get('/b'), api.get('/c')]);
    expect(res.map((r) => r.data.url)).toEqual(['/a', '/b', '/c']);
    expect(count('/auth/refresh')).toBe(1);

    session = false;
    await api.get('/a');
    expect(count('/auth/refresh')).toBe(2);
  });

  it('si el refresh falla no reintenta y devuelve el 401', async () => {
    refreshStatus = 401;
    await expect(api.get('/a')).rejects.toMatchObject({ response: { status: 401 } });
    expect(count('/auth/refresh')).toBe(1);
    expect(count('/a')).toBe(1);
  });

  it('no entra en bucle si después de renovar sigue el 401', async () => {
    const adapter = api.defaults.adapter;
    api.defaults.adapter = (config) => {
      session = false;
      return adapter(config).finally(() => {
        session = false;
      });
    };
    await expect(api.get('/a')).rejects.toMatchObject({ response: { status: 401 } });
    expect(count('/auth/refresh')).toBe(1);
    expect(count('/a')).toBe(2);
  });

  it('al recargar el panel, /auth/me renueva la sesión; en el sitio público no', async () => {
    await expect(api.get('/auth/me')).rejects.toMatchObject({ response: { status: 401 } });
    expect(count('/auth/refresh')).toBe(0);
    window.history.pushState({}, '', '/admin');
    await expect(api.get('/auth/me')).resolves.toMatchObject({ status: 200 });
    expect(count('/auth/refresh')).toBe(1);
  });

  it('en el sitio público, /auth/me renueva si hubo una sesión', async () => {
    markSession(true);
    await expect(api.get('/auth/me')).resolves.toMatchObject({ status: 200 });
    expect(count('/auth/refresh')).toBe(1);
    expect(mayHaveSession()).toBe(true);
  });

  it('si la renovación da 401 olvida la sesión y no vuelve a intentar', async () => {
    markSession(true);
    refreshStatus = 401;
    await expect(api.get('/auth/me')).rejects.toMatchObject({ response: { status: 401 } });
    await expect(api.get('/auth/me')).rejects.toMatchObject({ response: { status: 401 } });
    expect(count('/auth/refresh')).toBe(1);
    expect(mayHaveSession()).toBe(false);
  });

  it('una falla del servidor al renovar no borra la marca', async () => {
    markSession(true);
    refreshStatus = 503;
    await expect(api.get('/auth/me')).rejects.toMatchObject({ response: { status: 401 } });
    expect(mayHaveSession()).toBe(true);
  });

  it('devuelve el error del reintento, no el 401 original', async () => {
    await expect(api.post('/bad')).rejects.toMatchObject({ response: { status: 400 } });
  });
});

describe('caché del CDN', () => {
  it('solo el panel agrega t a los GET', async () => {
    session = true;
    await api.get('/posts', { params: { limit: 1 } });
    window.history.pushState({}, '', '/admin/publicaciones');
    await api.get('/posts', { params: { limit: 1 } });
    await api.post('/posts');
    expect(requests[0].params).toEqual({ limit: 1 });
    expect(requests[1].params).toEqual({ limit: 1, t: expect.any(Number) });
    expect(requests[2].params).toBeUndefined();
  });
});
