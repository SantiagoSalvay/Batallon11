import { useCallback, useEffect, useRef } from 'react';
import { useLocation, useSearchParams } from 'react-router';
import { api } from '../services/api.js';

// Uno solo a la vez: el segundo pisaría la cookie del primero (StrictMode, o enviar mientras se pide).
let opening = null;
const openCallback = (to) => {
  opening ??= api
    // Garantiza que la cookie CSRF exista antes de un POST que la exige.
    .get('/auth/prepare')
    .catch(() => {})
    .then(() => api.post('/auth/callback', { to }))
    .then(({ data }) => data.callback)
    .finally(() => {
      opening = null;
    });
  return opening;
};

/**
 * Identificador del formulario de ingreso o registro: vive en ?callback= y sirve para un solo envío.
 * `link` conserva el identificador y la página pedida al pasar de un formulario al otro.
 */
export function useAccessCallback() {
  const { state } = useLocation();
  const [params, setParams] = useSearchParams();
  const callback = params.get('callback');
  const from = typeof state?.from === 'string' ? state.from : undefined;

  // Siempre la dirección actual, y nada si la persona ya se fue de la página.
  const show = useRef(null);
  useEffect(() => {
    show.current = (value) => {
      const next = new URLSearchParams(params);
      next.set('callback', value);
      setParams(next, { replace: true, state });
    };
    return () => {
      show.current = null;
    };
  });

  const renew = useCallback(async () => {
    const value = await openCallback(from);
    show.current?.(value);
    return value;
  }, [from]);

  /** `request` recibe el identificador. Si ya no sirve pide otro y prueba una vez más, sin avisar. */
  const send = async (request) => {
    const current = callback || (await renew());
    try {
      return await request(current);
    } catch (err) {
      if (err.response?.data?.code !== 'CALLBACK_INVALID') throw err;
      return request(await renew());
    }
  };

  const link = (pathname) => ({
    to: { pathname, search: callback ? `?${new URLSearchParams({ callback })}` : '' },
    state: { from },
  });

  return { callback, from, link, renew, send };
}
