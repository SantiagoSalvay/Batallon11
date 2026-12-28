import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { m as motion } from 'framer-motion';
import { useCookieConsent } from '../context/CookieConsentContext.jsx';
import { fadeUp } from '../lib/motion.js';
import { useEscape } from '../lib/useEscape.js';

const buttonClass = 'public-button-outline !w-full !px-1';
const linkClass =
  '-mt-3.5 inline-flex min-h-12 items-center font-semibold text-petrol-900 underline underline-offset-4';

function Preferences({ headingRef }) {
  const { external, save, closePreferences } = useCookieConsent();
  const [checked, setChecked] = useState(external);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save(checked);
      }}
    >
      <h2 ref={headingRef} tabIndex={-1} className="font-serif text-lg font-bold text-petrol-900 !outline-none">
        Preferencias de cookies
      </h2>
      <div className="mt-2 grid gap-3 text-sm leading-5 text-slate-700 sm:grid-cols-2 sm:gap-8">
        <p>
          <strong className="block text-petrol-950">Necesarias: siempre activas</strong>
          Mantienen la sesión, la seguridad y tus preferencias.
        </p>
        <label className="flex min-h-12 cursor-pointer gap-3">
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
            className="mt-0.5 h-6 w-6 shrink-0 accent-petrol-600"
          />
          <span>
            <strong className="block text-petrol-950">Contenido externo</strong>
            El mapa de la portada. Lo carga Google, que recibe tu dirección IP.
          </span>
        </label>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2 letra:grid-cols-1 sm:ml-auto sm:max-w-sm">
        <button type="button" onClick={closePreferences} className={buttonClass}>
          Cancelar
        </button>
        <button type="submit" className={buttonClass}>
          Guardar elección
        </button>
      </div>
    </form>
  );
}

/**
 * Aviso y preferencias de cookies. Está primero en el documento, para el teclado y el lector de
 * pantalla, pero `order-last` + `sticky` lo dejan abajo: ocupa su lugar al final de la página,
 * así que nunca tapa el pie ni corre el contenido.
 */
export default function CookieNotice() {
  const { decided, save, preferencesOpen, openPreferences, closePreferences, openerRef } = useCookieConsent();
  const headingRef = useRef(null);
  const configureRef = useRef(null);
  const wasOpen = useRef(false);

  useEscape(preferencesOpen && closePreferences);

  useEffect(() => {
    if (preferencesOpen) {
      headingRef.current.focus({ preventScroll: true });
    } else if (wasOpen.current) {
      const target = openerRef.current?.isConnected ? openerRef.current : configureRef.current;
      target?.focus({ preventScroll: true });
    }
    wasOpen.current = preferencesOpen;
  }, [preferencesOpen, openerRef]);

  if (decided && !preferencesOpen) return null;

  return (
    <motion.section
      variants={fadeUp}
      initial="hidden"
      animate="visible"
      aria-label="Aviso de cookies"
      className="aviso-cookies sticky bottom-0 z-30 order-last max-h-[85svh] overflow-y-auto border-t border-slate-300 bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgb(4_41_59/0.15)]"
    >
      <div className="container-app py-3 sm:py-4">
        {preferencesOpen ? (
          <Preferences headingRef={headingRef} />
        ) : (
          <div className="grid gap-2 sm:gap-3 lg:grid-cols-[1fr_26rem] lg:items-center lg:gap-8">
            <p className="text-sm leading-tight text-slate-700">
              Usamos cookies necesarias. El mapa de Google se carga solo si lo aceptás.{' '}
              <Link to="/cookies" className={linkClass}>
                Más información
              </Link>
            </p>
            <div className="grid grid-cols-3 gap-2 letra:grid-cols-1">
              <button type="button" onClick={() => save(true)} className={buttonClass}>
                Aceptar
              </button>
              <button type="button" onClick={() => save(false)} className={buttonClass}>
                Rechazar
              </button>
              <button ref={configureRef} type="button" onClick={openPreferences} className={buttonClass}>
                Configurar
              </button>
            </div>
          </div>
        )}
      </div>
    </motion.section>
  );
}
