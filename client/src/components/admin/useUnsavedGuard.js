import { useEffect, useRef, useState } from 'react';

/**
 * Pregunta antes de perder cambios. BrowserRouter no tiene useBlocker, así que se cubre a mano: cerrar o
 * recargar, los enlaces, "Cerrar sesión" y el botón Atrás. `guard(fn)` sirve para lo que cambia adentro
 * de la pantalla; `target` y `stay` van a un DeleteDialog. `release(fn)` es para cerrar la pantalla, ya guardada
 * o descartada: primero gasta la entrada repetida, para que Atrás no reabra el formulario.
 */
export function useUnsavedGuard(dirty, text) {
  const [target, setTarget] = useState(null);
  const live = useRef({});
  live.current.dirty = dirty;

  const ask = (run) =>
    setTarget({
      title: '¿Salir sin guardar?',
      text,
      confirmLabel: 'Salir sin guardar',
      cancelLabel: 'Seguir acá',
      run,
    });
  live.current.ask = ask;

  useEffect(() => {
    if (!dirty) return undefined;
    const { current } = live;
    // Una entrada repetida en el historial: Atrás la gasta sin salir de la pantalla y da tiempo a preguntar.
    if (!current.extra) {
      window.history.pushState(window.history.state, '');
      current.extra = true;
    }
    const onUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    const onClick = (e) => {
      if (current.passing || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const el = e.target.closest?.('a[href], button');
      if (!el) return;
      const leaves =
        el.tagName === 'A'
          ? el.target !== '_blank' && /^https?:$/.test(el.protocol) &&
            // La dirección sin ?nuevo o ?editar también cierra el formulario.
            (el.pathname !== window.location.pathname || el.search !== window.location.search)
          : /cerrar sesión/i.test(el.getAttribute('aria-label') ?? el.textContent);
      if (!leaves) return;
      e.preventDefault();
      e.stopPropagation();
      current.ask(() => {
        current.passing = true;
        el.click();
        current.passing = false;
      });
    };
    window.addEventListener('beforeunload', onUnload);
    document.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('beforeunload', onUnload);
      document.removeEventListener('click', onClick, true);
    };
  }, [dirty]);

  useEffect(() => {
    const { current } = live;
    const onPop = () => {
      if (!current.extra) return;
      current.extra = false;
      if (!current.dirty) {
        window.history.back();
        return;
      }
      current.wentBack = true;
      current.ask(() => {
        current.wentBack = false;
        window.history.back();
      });
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const stay = () => {
    const { current } = live;
    if (current.wentBack) {
      current.wentBack = false;
      current.extra = true;
      window.history.pushState(window.history.state, '');
    }
    setTarget(null);
  };

  const release = (run) => {
    const { current } = live;
    if (!current.extra) {
      run();
      return;
    }
    current.extra = false;
    window.addEventListener('popstate', () => run(), { once: true });
    window.history.back();
  };

  return { guard: (run) => (dirty ? ask(run) : run()), target, stay, release };
}
