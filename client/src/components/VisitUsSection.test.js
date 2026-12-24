import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CookieConsentProvider } from '../context/CookieConsentContext.jsx';
import { CHOICE_KEY } from '../lib/cookieChoice.js';
import CookieNotice from './CookieNotice.jsx';
import VisitUsSection from './VisitUsSection.jsx';

vi.mock('../lib/siteConfig.js', () => ({
  BATTALION_MAP_EMBED_URL: 'https://mapa.test/embed',
  BATTALION_MAP_OPEN_URL: 'https://mapa.test/abrir',
}));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let root;
const button = (text) => [...document.querySelectorAll('button')].find((b) => b.textContent === text);
const click = (text) => act(() => button(text).click());
const map = () => document.querySelector('iframe');

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '<div id="root"></div>';
  root = createRoot(document.getElementById('root'));
  act(() =>
    root.render(h(MemoryRouter, null, h(CookieConsentProvider, null, h(CookieNotice), h(VisitUsSection))))
  );
});
afterEach(() => act(() => root.unmount()));

it('sin permiso no carga el mapa, tampoco después de rechazar', () => {
  expect(map()).toBeNull();
  click('Rechazar');
  expect(map()).toBeNull();
  expect(button('Aceptar')).toBeUndefined();
  expect(JSON.parse(localStorage.getItem(CHOICE_KEY)).external).toBe(false);
});

it('"Ver el mapa" lo carga, y retirar el permiso en otra pestaña lo saca', () => {
  click('Ver el mapa');
  expect(map().src).toBe('https://mapa.test/embed');
  localStorage.clear();
  act(() => window.dispatchEvent(new StorageEvent('storage', { key: null })));
  expect(map()).toBeNull();
});

it('en "Configurar" nada viene marcado, y cancelar no guarda nada', () => {
  click('Configurar');
  expect(document.querySelector('input[type=checkbox]').checked).toBe(false);
  click('Cancelar');
  expect(localStorage.getItem(CHOICE_KEY)).toBeNull();
  expect(document.activeElement).toBe(button('Configurar'));
});
