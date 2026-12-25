import { api } from '../../services/api.js';
import { CSRF_COOKIE } from '../../services/securityConstants.js';

/**
 * La cookie CSRF dura un día y la sesión se renueva sola: en una pestaña que quedó abierta desde ayer, todo
 * lo que escribe daría 403, y reintentar también. Si falta, se pide otra antes de mandar.
 */
export async function ensureCsrf(config) {
  if (config.method !== 'get' && !document.cookie.includes(`${CSRF_COOKIE}=`)) {
    // Si falla, el pedido sigue y muestra su propio error.
    await api.get('/auth/prepare', { timeout: 10000 }).catch(() => {});
  }
  return config;
}

// Los interceptores de pedido corren del último al primero: éste va antes del que copia la cookie en el encabezado.
api.interceptors.request.use(ensureCsrf);
