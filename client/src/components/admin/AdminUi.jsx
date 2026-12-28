import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, Pencil, Trash2, TriangleAlert } from 'lucide-react';
import { api, asset } from '../../services/api.js';
import { errorMessage } from './useAdminSection.js';

export function Notice({ type = 'ok', children }) {
  const Icon = type === 'ok' ? CheckCircle2 : TriangleAlert;
  return (
    <p
      role={type === 'ok' ? 'status' : 'alert'}
      className={`panel-aviso ${type === 'ok' ? 'panel-aviso-ok' : 'panel-aviso-error'}`}
    >
      <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

/** Cargando, error o vacío; con contenido muestra `children`. */
export function ListState({ items, failed, load, emptyTitle, emptyText, emptyAction, children }) {
  if (failed) {
    return (
      <div className="panel-vacio" role="alert">
        <p className="font-serif text-xl font-bold text-petrol-900">No se pudo cargar</p>
        <p className="mt-1 text-slate-700">Revisá la conexión a internet y volvé a intentar.</p>
        <button type="button" onClick={load} className="public-button-outline mt-4">
          Probar de nuevo
        </button>
      </div>
    );
  }
  if (!items) {
    return (
      <div role="status" className="space-y-3">
        <span className="sr-only">Cargando…</span>
        {[0, 1, 2].map((i) => (
          <div key={i} className="public-tint h-20 rounded-md motion-safe:animate-pulse" />
        ))}
      </div>
    );
  }
  if (items.length === 0) {
    return (
      <div className="panel-vacio">
        <p className="font-serif text-xl font-bold text-petrol-900">{emptyTitle}</p>
        <p className="mt-1 max-w-md text-slate-700">{emptyText}</p>
        {emptyAction && <div className="mt-4">{emptyAction}</div>}
      </div>
    );
  }
  return children;
}

export function StatusPill({ published }) {
  return (
    <span className={`panel-estado ${published ? 'panel-estado-si' : 'panel-estado-no'}`}>
      {published ? 'Publicada' : 'Borrador'}
    </span>
  );
}

/** Fila de lista: foto, título, detalle y acciones con nombre. */
export function ItemRow({ image, title, pill, detail, onEdit, onDelete }) {
  return (
    <li className="public-card flex flex-wrap items-center gap-x-4 gap-y-3 rounded-md p-3 sm:flex-nowrap">
      {image ? (
        <img src={asset(image)} alt="" loading="lazy" className="h-16 w-20 shrink-0 rounded object-cover" />
      ) : (
        <div className="public-tint grid h-16 w-20 shrink-0 place-items-center rounded text-xs text-slate-600">
          Sin foto
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 font-bold leading-snug text-petrol-900">{title}</p>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-600">
          {pill}
          {detail}
        </p>
      </div>
      <div className="flex w-full gap-2 sm:w-auto">
        <button type="button" onClick={onEdit} className="panel-accion" aria-label={`Editar ${title}`}>
          <Pencil className="h-4 w-4" aria-hidden="true" />
          Editar
        </button>
        <button
          type="button"
          onClick={onDelete}
          className="panel-accion panel-accion-borrar"
          aria-label={`Eliminar ${title}`}
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          Eliminar
        </button>
      </div>
    </li>
  );
}

/**
 * Confirmación antes de borrar. `target` es { url, title, name } o null; `text` reemplaza el texto.
 * Para otra acción: `run` o `method`, `confirmLabel`, `cancelLabel`, `busyLabel` y `failText`; `list` son
 * nombres para mostrar y `safe` saca el rojo del botón.
 */
export function DeleteDialog({ target, onClose, onDeleted }) {
  const ref = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (target) {
      setError(null);
      ref.current.showModal();
    } else {
      ref.current.close();
    }
  }, [target]);

  const confirmDelete = async () => {
    setBusy(true);
    setError(null);
    try {
      await (target.run ? target.run() : api[target.method ?? 'delete'](target.url));
      onClose();
      await onDeleted?.();
    } catch (err) {
      setError(errorMessage(err, target.failText ?? 'No se pudo eliminar.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="borrar-titulo" className="panel-dialogo">
      <h2 id="borrar-titulo" className="font-serif text-xl font-bold text-petrol-900">
        {target?.title}
      </h2>
      {target?.image && (
        <img src={asset(target.image)} alt="" className="mt-4 h-32 rounded object-cover" />
      )}
      <p className="mt-2 break-words text-slate-700">
        {target?.text ?? (
          <>
            {target?.name ? `“${target.name}” se borra del sitio.` : 'Se borra del sitio.'} {target?.note} No se puede
            deshacer.
          </>
        )}
      </p>
      {target?.list && (
        <ul tabIndex={0} aria-label="Nombres" className="mt-3 max-h-56 list-disc space-y-1 overflow-y-auto pl-5 font-semibold [overflow-wrap:anywhere]">
          {target.list.map((name, i) => (
            <li key={i}>{name}</li>
          ))}
        </ul>
      )}
      {error && (
        <div className="mt-4">
          <Notice type="error">{error}</Notice>
        </div>
      )}
      <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button type="button" onClick={onClose} disabled={busy} className="public-button-outline !w-full sm:!w-fit">
          {target?.cancelLabel ?? 'No, dejarlo'}
        </button>
        <button type="button" onClick={confirmDelete} disabled={busy} className={target?.safe ? 'panel-guardar' : 'panel-boton-borrar'}>
          {busy ? (target?.busyLabel ?? 'Eliminando…') : (target?.confirmLabel ?? 'Sí, eliminar')}
        </button>
      </div>
    </dialog>
  );
}

/**
 * Marco de los formularios. Si guardar falla, lo escrito queda en pantalla;
 * si sale bien, `onSaved` cierra o limpia.
 */
export function AdminForm({ title, onSave, onSaved, onCancel, saveLabel, failText, children }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [changed, setChanged] = useState(false);
  const [leaving, setLeaving] = useState(null);
  const heading = useRef(null);

  useEffect(() => {
    heading.current.focus({ preventScroll: true });
  }, []);

  const askLeave = () =>
    setLeaving({
      title: '¿Volver sin guardar?',
      text: 'Lo que escribiste o elegiste se pierde.',
      confirmLabel: 'Sí, volver sin guardar',
      cancelLabel: 'Seguir acá',
      run: onCancel,
    });

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await onSave();
    } catch (err) {
      setError(errorMessage(err, failText));
      setSaving(false);
      return;
    }
    setSaving(false);
    onSaved();
  };

  return (
    <section>
      {onCancel && (
        <button
          type="button"
          onClick={() => (changed ? askLeave() : onCancel())}
          className="mb-4 inline-flex min-h-12 items-center gap-2 font-semibold text-petrol-600 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Volver sin guardar
        </button>
      )}
      <form onSubmit={submit} onChange={() => setChanged(true)} className="public-card max-w-3xl space-y-6 rounded-lg p-4 sm:p-7">
        <h1 ref={heading} tabIndex={-1} className="font-serif text-2xl font-bold text-petrol-900 !outline-none">{title}</h1>
        {children}
        {error && <Notice type="error">{error}</Notice>}
        <button type="submit" disabled={saving} className="panel-guardar">
          {saving ? 'Guardando…' : saveLabel}
        </button>
      </form>
      <DeleteDialog target={leaving} onClose={() => setLeaving(null)} />
    </section>
  );
}
