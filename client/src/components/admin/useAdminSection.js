import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { api } from '../../services/api.js';
import './csrf.js';

/** Mensaje para mostrar cuando falla una acción: el del servidor o uno que diga qué hacer. */
export function errorMessage(err, fallback) {
  if (err.response?.data?.message) return err.response.data.message;
  if (err.response?.status === 413) return 'Las fotos pesan demasiado. Probá con menos fotos.';
  if (!err.response) return `${fallback} Revisá la conexión y probá de nuevo.`;
  return `${fallback} Probá de nuevo en un rato.`;
}

/** Trae una lista de la API; `items` es null mientras carga. */
export function useAdminList(url, params) {
  const [items, setItems] = useState(null);
  const [failed, setFailed] = useState(false);
  const query = JSON.stringify(params ?? {});

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const { data } = await api.get(url, { params: JSON.parse(query) });
      setItems(data);
    } catch {
      setFailed(true);
    }
  }, [url, query]);

  useEffect(() => {
    load();
  }, [load]);

  return { items, failed, load };
}

/**
 * Pantalla de lista + formulario. Qué formulario está abierto vive en la URL
 * (?nuevo / ?editar=ID), así el botón Atrás del celular vuelve a la lista.
 */
export function useAdminSection(url, params) {
  const list = useAdminList(url, params);
  const [notice, setNotice] = useState(null);
  const [search, setSearch] = useSearchParams();

  const go = (key, value) => {
    setSearch(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete('nuevo');
        next.delete('editar');
        if (key) next.set(key, value);
        return next;
      },
      { replace: !key }
    );
  };

  const open = (key, value) => {
    setNotice(null);
    go(key, value);
  };

  return {
    ...list,
    notice,
    isNew: search.has('nuevo'),
    editing: list.items?.find((item) => String(item.id) === search.get('editar')) ?? null,
    openNew: () => open('nuevo', '1'),
    openEdit: (item) => open('editar', String(item.id)),
    close: () => go(),
    /** Después de guardar o borrar: avisa, vuelve a la lista y la actualiza. */
    done: async (message) => {
      setNotice(message);
      if (search.has('nuevo') || search.has('editar')) go();
      await list.load();
    },
  };
}
