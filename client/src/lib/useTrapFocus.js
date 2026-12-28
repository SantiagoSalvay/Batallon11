import { useEffect } from 'react';

const FOCUSABLE = 'button:not(:disabled), a[href], [tabindex="0"]';

/** Con un visor abierto, Tab y Shift+Tab dan la vuelta adentro de `ref` en vez de seguir por la página de atrás. */
export function useTrapFocus(ref, open) {
  useEffect(() => {
    if (!open) return undefined;
    // En el documento y no en el visor: al tocar la foto, el foco queda en la página.
    const onKey = (e) => {
      if (e.key !== 'Tab' || !ref.current) return;
      const items = [...ref.current.querySelectorAll(FOCUSABLE)];
      const at = items.indexOf(document.activeElement);
      const isEdge = at === (e.shiftKey ? 0 : items.length - 1);
      if (at !== -1 && !isEdge) return;
      e.preventDefault();
      (e.shiftKey ? items.at(-1) : items[0])?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [ref, open]);
}
