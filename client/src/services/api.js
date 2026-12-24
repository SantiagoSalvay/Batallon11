import axios from 'axios';
import { CSRF_COOKIE } from './securityConstants.js';

const isDev = import.meta.env.DEV;
const configuredApi = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

/**
 * En desarrollo usamos rutas relativas (/api, /uploads) para que el proxy de Vite
 * funcione desde el celular vía IP de la red local, no solo desde localhost.
 */
const apiOrigin = isDev ? '' : configuredApi;
const assetsOrigin = isDev ? '' : configuredApi;

export const api = axios.create({
  baseURL: apiOrigin ? `${apiOrigin}/api` : '/api',
  withCredentials: true,
});

export const asset = (path) => {
  if (!path) return '';
  if (/^https?:\/\//.test(path)) return path;
  if (path.startsWith('/')) {
    return assetsOrigin ? `${assetsOrigin}${path}` : path;
  }
  return assetsOrigin ? `${assetsOrigin}/${path}` : `/${path}`;
};

function getCookie(name) {
  const safe = name.replace(/[.$?*|{}()[\]\\/+^]/g, '\\$&');
  const m = document.cookie.match(new RegExp(`(?:^|; )${safe}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : '';
}

const inPanel = () => window.location.pathname.startsWith('/admin');

api.interceptors.request.use((config) => {
  const csrf = getCookie(CSRF_COOKIE);
  if (csrf) {
    config.headers = config.headers || {};
    config.headers['X-CSRF-Token'] = csrf;
  }
  // El CDN guarda los listados públicos unos segundos; con ?t= el panel ve siempre lo último.
  if (config.method === 'get' && inPanel()) {
    config.params = { ...config.params, t: Date.now() };
  }
  return config;
});

// Marca sin datos: en el sitio público evita pedir una renovación por cada visita anónima.
const SESSION_MARK = 'batallon11-sesion';

export function mayHaveSession() {
  try {
    return localStorage.getItem(SESSION_MARK) === '1';
  } catch {
    return false;
  }
}

export function markSession(active) {
  try {
    if (active) localStorage.setItem(SESSION_MARK, '1');
    else localStorage.removeItem(SESSION_MARK);
  } catch {
    // ignorar
  }
}

// El refresh token rota en cada uso: los 401 simultáneos esperan la misma renovación.
let refreshing = null;
const refreshSession = () => {
  refreshing ??= api
    .post('/auth/refresh')
    .then(
      () => markSession(true),
      (err) => {
        // Sin conexión o con el servidor caído la sesión puede seguir viva.
        if (err.response?.status === 401) markSession(false);
        throw err;
      }
    )
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
};

api.interceptors.response.use(
  (r) => {
    // El dev server devuelve index.html (200) para rutas que no matchean el proxy,
    // así que una respuesta HTML donde esperamos JSON es un error de configuración,
    // no datos válidos. Rechazarla evita que el componente reciba un string.
    const contentType = r.headers?.['content-type'] || '';
    if (typeof r.data === 'string' && contentType.includes('text/html')) {
      return Promise.reject(
        new Error(`Respuesta inválida de la API en ${r.config?.url}: se recibió HTML en lugar de JSON.`)
      );
    }
    return r;
  },
  async (error) => {
    const originalConfig = error.config;
    if (!originalConfig || originalConfig._retry) {
      return Promise.reject(error);
    }
    if (error.response?.status === 401) {
      const url = originalConfig.url || '';
      if (
        url.includes('/auth/login') ||
        url.includes('/auth/refresh') ||
        // Para un visitante anónimo un 401 es lo normal; en el panel, o si hubo sesión,
        // el access token puede estar vencido y hay que renovar.
        (url.includes('/auth/me') && !inPanel() && !mayHaveSession())
      ) {
        return Promise.reject(error);
      }
      originalConfig._retry = true;
      try {
        await refreshSession();
      } catch {
        return Promise.reject(error); // sesión terminada
      }
      return api(originalConfig);
    }
    return Promise.reject(error);
  }
);
