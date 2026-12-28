import { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { loginErrorMessage } from '../lib/loginError.js';
import { NewTabLink } from './AccessFields.jsx';
import LEGAL from '../../../shared/legal.json';
import { sendAs } from './family/useSend.js';

const errorMessage = (err) => {
  const { status, data } = err.response || {};
  if (status === 401) return 'Pasó mucho tiempo y tu cuenta se cerró. Volvé a entrar.';
  // sendAs: en otra pestaña entró otra cuenta.
  return status === 409 ? data.message : loginErrorMessage(err);
};

/**
 * No muestra nada si el servidor no tiene las claves de Google. Colores, medidas y texto según
 * https://developers.google.com/identity/branding-guidelines
 * Con intent="link", `userId` es la cuenta que se ve en pantalla. Con intent="login", `callback` es el
 * identificador del formulario: así se vuelve a la página pedida.
 */
export default function GoogleButton({ intent, userId, callback, separator = false }) {
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    api
      .get('/auth/google/status')
      .then(({ data }) => active && setEnabled(data.enabled === true))
      .catch(() => {});
    // Al volver atrás desde Google el navegador puede mostrar la página tal como quedó.
    const restore = (e) => e.persisted && setLoading(false);
    window.addEventListener('pageshow', restore);
    return () => {
      active = false;
      window.removeEventListener('pageshow', restore);
    };
  }, []);

  const start = async () => {
    if (loading) return;
    setError(null);
    setLoading(true);
    try {
      // Garantiza que la cookie CSRF exista antes de un POST que la exige.
      await api.get('/auth/prepare').catch(() => {});
      const url = '/auth/google/start';
      const { data } = await (intent === 'link'
        ? sendAs(userId, 'post', url, { intent })
        : api.post(url, { intent, callback }));
      window.location.assign(data.url);
    } catch (err) {
      setError(errorMessage(err));
      setLoading(false);
    }
  };

  if (!enabled) return null;

  return (
    <div>
      {/* aria-disabled y no disabled: así no se pierde el foco del teclado. */}
      <button
        type="button"
        onClick={start}
        aria-disabled={loading}
        className="flex min-h-12 w-full items-center justify-center gap-2.5 rounded border border-[#747775] bg-[#ffffff] px-3 text-sm font-medium text-[#1f1f1f] transition-shadow hover:shadow-md aria-disabled:cursor-wait aria-disabled:opacity-70 [.page-dark_&]:border-[#8e918f] [.page-dark_&]:bg-[#131314] [.page-dark_&]:text-[#e3e3e3]"
        style={{ fontFamily: "'Google Sans', Roboto, Archivo, sans-serif" }}
      >
        <img src="/img/google.svg" alt="" width="20" height="20" />
        {loading ? 'Abriendo Google…' : 'Continuar con Google'}
      </button>
      {intent === 'login' && LEGAL.registroAbierto && (
        <p className="mt-2 text-sm leading-6 text-slate-700">
          Si es tu primera vez, creamos tu cuenta con tu nombre y tu email.{' '}
          <NewTabLink to="/privacidad">Leé la política de privacidad</NewTabLink>
        </p>
      )}
      <div role="alert">
        {error && (
          <p className="mt-3 rounded-md border-l-4 border-rojo bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
            {error}
          </p>
        )}
      </div>
      {separator && (
        <p className="my-6 flex items-center gap-3 text-sm text-slate-600 before:h-px before:flex-1 before:bg-slate-300 after:h-px after:flex-1 after:bg-slate-300">
          o con tu email
        </p>
      )}
    </div>
  );
}
