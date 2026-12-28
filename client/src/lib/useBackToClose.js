import { useEffect, useRef } from 'react';

// De todo el módulo: hay un solo visor abierto a la vez.
let closing;

/**
 * Con un visor abierto, el botón Atrás del celular lo cierra en vez de salir de la página. Suma una entrada
 * marcada al historial y, si se cierra con su botón, la gasta. Al cerrar devuelve el foco adonde estaba.
 */
export function useBackToClose(open, onClose) {
  const close = useRef(onClose);
  close.current = onClose;
  const opener = useRef(null);
  // Al dibujar y no en el efecto: para entonces el foco ya pasó al visor.
  if (open) opener.current ??= document.activeElement;

  useEffect(() => {
    if (!open) return undefined;
    clearTimeout(closing);
    // Ya puede estar: StrictMode monta dos veces, y Adelante vuelve a una entrada marcada sin abrir nada.
    if (!window.history.state?.visor) window.history.pushState({ ...window.history.state, visor: true }, '');
    const onPop = () => {
      if (!window.history.state?.visor) close.current();
    };
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      // Un turno después: si StrictMode lo vuelve a montar, no se cerró.
      closing = setTimeout(() => {
        opener.current?.focus({ preventScroll: true });
        opener.current = null;
        if (window.history.state?.visor) window.history.back();
      });
    };
  }, [open]);
}
