import { act, createElement as h, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MemberRoute from '../components/MemberRoute.jsx';
import ProtectedRoute from '../components/ProtectedRoute.jsx';
import { AuthProvider, useAuth } from '../context/AuthContext.jsx';
import { api } from '../services/api.js';
import AccessLayout from './AccessLayout.jsx';

vi.mock('../services/api.js', () => ({ api: { get: vi.fn(), post: vi.fn() }, markSession: vi.fn() }));
vi.mock('../../../shared/legal.json', () => ({ default: { registroAbierto: true } }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const invalid = () => ({ response: { status: 409, data: { code: 'CALLBACK_INVALID', message: 'Recargala' } } });
const callbacks = () => api.post.mock.calls.filter(([url]) => url === '/auth/callback');
const sent = (url) => api.post.mock.calls.filter(([u]) => u === url).map(([, body]) => body);
const $ = (selector) => document.querySelector(selector);

let root;
let where;
let go;
let me;
let answers;

function Where() {
  where = useLocation();
  go = useNavigate();
  return null;
}
function Panel() {
  const { logout } = useAuth();
  // Como AdminLayout: cierra la sesión y vuelve al sitio.
  const leave = async () => {
    await logout();
    go('/');
  };
  return h('button', { id: 'salir', onClick: leave }, 'Salir');
}

async function visit(...initialEntries) {
  const access = (path) => h(Route, { path, element: null });
  await act(async () =>
    root.render(
      h(StrictMode, null,
        h(MemoryRouter, { initialEntries },
          h(AuthProvider, null,
            h(Routes, null,
              h(Route, { element: h(AccessLayout) }, access('/iniciar-sesion'), access('/registro')),
              h(Route, { path: '/mi-familia/*', element: h(MemberRoute, null, 'familia') }),
              h(Route, { path: '/admin/*', element: h(ProtectedRoute, null, h(Panel)) }),
              h(Route, { path: '*', element: 'sitio' })),
            h(Where))))
    )
  );
}
const param = () => new URLSearchParams(where.search).get('callback');
const click = (selector) => act(async () => $(selector).click());
const submit = () => click('button.public-button-primary');
const fill = (values) =>
  act(async () => {
    for (const [id, value] of Object.entries(values)) {
      const input = document.getElementById(id);
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });
const credentials = { email: 'ana@ejemplo.test', password: 'Clave-Inventada-77' };

beforeEach(() => {
  window.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {}, addListener() {} });
  window.scrollTo = () => {};
  me = null;
  answers = {
    '/auth/login': async () => ({ data: { user: { id: 'u', role: 'MEMBER' }, redirectTo: '/mi-familia' } }),
    '/auth/register': async () => ({ data: { ok: true } }),
    '/auth/logout': async () => ({ data: {} }),
  };
  let count = 0;
  answers['/auth/callback'] = async () => ({ data: { callback: `cb${(count += 1)}` } });
  vi.clearAllMocks();
  api.post.mockImplementation((url, body) => answers[url](body));
  api.get.mockImplementation(async (url) => {
    if (url === '/auth/me' && !me) throw new Error('401');
    return { data: { user: me, enabled: false } };
  });
  document.body.innerHTML = '<div id="root"></div>';
  root = createRoot($('#root'));
});
afterEach(() => act(() => root.unmount()));

describe('identificador en la dirección', () => {
  it('pide uno solo aunque React monte dos veces, y conserva de dónde venía', async () => {
    await visit('/mi-familia/uniformes');
    expect(where.pathname).toBe('/iniciar-sesion');
    expect(callbacks()).toEqual([['/auth/callback', { to: '/mi-familia/uniformes' }]]);
    expect(param()).toBe('cb1');
    expect(where.state).toEqual({ from: '/mi-familia/uniformes' });
  });

  it('si ya viene en la dirección, usa ese', async () => {
    await visit('/iniciar-sesion?callback=guardado');
    expect(callbacks()).toEqual([]);
    await fill(credentials);
    await submit();
    expect(sent('/auth/login')).toEqual([{ ...credentials, callback: 'guardado' }]);
    expect(where.pathname).toBe('/mi-familia');
  });

  it('el aviso de Google se saca de la dirección sin perder el identificador', async () => {
    await visit('/iniciar-sesion?google=equipo');
    expect(where.search).toBe('?callback=cb1');
    expect($('[role=alert]').textContent).toContain('equipo');
  });

  it('pasar de un formulario al otro conserva el identificador y el destino', async () => {
    await visit('/admin/eventos');
    await click('a[href^="/registro"]');
    expect($('#dni')).not.toBeNull();
    expect(where.pathname + where.search).toBe('/registro?callback=cb1');
    await click('a[href^="/iniciar-sesion"]');
    expect(where.pathname + where.search).toBe('/iniciar-sesion?callback=cb1');
    expect(where.state).toEqual({ from: '/admin/eventos' });
    expect(callbacks()).toHaveLength(1);
  });

  it('si se cruza antes de que llegue, queda en la pantalla nueva y no se pide otro', async () => {
    let arrive;
    answers['/auth/callback'] = () => new Promise((resolve) => (arrive = resolve));
    await visit('/iniciar-sesion');
    await click('a[href="/registro"]');
    await act(async () => arrive({ data: { callback: 'tarde' } }));
    expect(where.pathname + where.search).toBe('/registro?callback=tarde');
    expect(callbacks()).toHaveLength(1);
  });

  it('si llega cuando la persona ya se fue, no la trae de vuelta', async () => {
    let arrive;
    answers['/auth/callback'] = () => new Promise((resolve) => (arrive = resolve));
    await visit('/iniciar-sesion');
    await act(async () => go('/galeria'));
    await act(async () => arrive({ data: { callback: 'tarde' } }));
    expect(where.pathname + where.search).toBe('/galeria');
  });
});

describe('enviar', () => {
  it('sin internet al abrir, el formulario se usa igual y lo pide al enviar', async () => {
    const works = answers['/auth/callback'];
    answers['/auth/callback'] = async () => Promise.reject(new Error('sin red'));
    await visit('/iniciar-sesion');
    await fill(credentials);
    await submit();
    expect($('#root').textContent).toContain('No hay conexión');
    expect($('#email').value).toBe(credentials.email);

    answers['/auth/callback'] = works;
    await submit();
    expect(sent('/auth/login')).toEqual([{ ...credentials, callback: 'cb1' }]);
    expect(where.pathname).toBe('/mi-familia');
  });

  it('dos pestañas: pide otro con el mismo destino y reintenta una vez, sin mostrar nada', async () => {
    const works = answers['/auth/login'];
    answers['/auth/login'] = async (body) => (body.callback === 'cb1' ? Promise.reject(invalid()) : works());
    await visit('/mi-familia/campamentos');
    await fill(credentials);
    await submit();
    expect(sent('/auth/login').map((b) => b.callback)).toEqual(['cb1', 'cb2']);
    expect(callbacks().map(([, body]) => body.to)).toEqual(['/mi-familia/campamentos', '/mi-familia/campamentos']);
    expect(where.pathname).toBe('/mi-familia');
  });

  it('si vuelve a fallar, avisa sin perder lo escrito y no insiste', async () => {
    answers['/auth/login'] = async () => Promise.reject(invalid());
    await visit('/iniciar-sesion');
    await fill(credentials);
    await submit();
    expect(sent('/auth/login')).toHaveLength(2);
    expect($('#root').textContent).toContain('Tocá el botón otra vez');
    expect($('#email').value).toBe(credentials.email);
    expect($('#password').value).toBe(credentials.password);
    expect(param()).toBe('cb2');
  });

  it('registro: reintenta igual y lleva el destino al ingreso, con un identificador nuevo', async () => {
    const works = answers['/auth/register'];
    answers['/auth/register'] = async (body) => (body.callback === 'viejo' ? Promise.reject(invalid()) : works());
    await visit({ pathname: '/registro', search: '?callback=viejo', state: { from: '/mi-familia/uniformes' } });
    await fill({
      ...credentials,
      firstName: 'Ana',
      lastName: 'Prueba',
      dni: '30123456',
      birthDate: '1985-05-04',
      address: 'Calle Falsa 123',
      phone: '3515550000',
      passwordConfirm: credentials.password,
    });
    await click('#acceptTerms');
    await submit();
    expect(sent('/auth/register').map((b) => b.callback)).toEqual(['viejo', 'cb1']);
    expect(where.pathname + where.search).toBe('/iniciar-sesion?callback=cb2');
    expect(where.state).toMatchObject({ registered: true, from: '/mi-familia/uniformes' });
    expect($('#email').value).toBe(credentials.email);
  });

  it('errores al lado del campo, y el código aparece sin borrar nada', async () => {
    const works = answers['/auth/login'];
    await visit('/iniciar-sesion');
    await submit();
    expect($('#email-error').textContent).toContain('nombre@correo.com');
    expect($('#password-error').textContent).toContain('Escribí tu contraseña');
    expect(sent('/auth/login')).toEqual([]);

    await fill(credentials);
    answers['/auth/login'] = async () => Promise.reject({ response: { status: 401, data: {} } });
    await submit();
    expect($('#password-error').textContent).toContain('no son correctos');
    expect(document.activeElement).toBe($('#password'));

    answers['/auth/login'] = async ({ totpCode }) =>
      totpCode ? works() : Promise.reject({ response: { status: 401, data: { code: 'MFA_REQUIRED' } } });
    await submit();
    expect($('[aria-invalid]')).toBeNull();
    expect($('#password').value).toBe(credentials.password);
    await fill({ totpCode: '12 34 56' });
    await submit();
    expect(sent('/auth/login').at(-1)).toEqual({ ...credentials, totpCode: '123456', callback: 'cb1' });
    expect(where.pathname).toBe('/mi-familia');
  });

  it('nunca navega fuera del sitio, diga lo que diga la respuesta', async () => {
    answers['/auth/login'] = async () => ({ data: { user: { role: 'MEMBER' }, redirectTo: '//malo.example.com' } });
    await visit('/iniciar-sesion');
    await fill(credentials);
    await submit();
    expect(where.pathname).toBe('/');
  });
});

describe('páginas protegidas', () => {
  it('sin sesión, el panel manda al ingreso y recuerda la página', async () => {
    await visit('/admin/eventos');
    expect(where.pathname).toBe('/iniciar-sesion');
    expect(where.state).toEqual({ from: '/admin/eventos' });
  });

  it('una familia no entra al panel, y el encargado de uniformes va al suyo', async () => {
    me = { id: 'u', role: 'MEMBER' };
    await visit('/admin/eventos');
    expect(where.pathname).toBe('/');
    act(() => root.unmount());
    root = createRoot($('#root'));
    me = { id: 'u', role: 'UNIFORMS' };
    await visit('/mi-familia');
    expect(where.pathname).toBe('/admin/uniformes');
  });

  it('al salir del panel se vuelve al sitio, no al ingreso', async () => {
    me = { id: 'u', role: 'ADMIN' };
    await visit('/admin');
    await click('#salir');
    expect(where.pathname).toBe('/');
  });
});
