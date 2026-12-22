import { useEffect } from 'react';

/** Llama a onEscape al apretar Escape; con un valor falso no escucha nada. */
export function useEscape(onEscape) {
  useEffect(() => {
    if (!onEscape) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onEscape();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onEscape]);
}
