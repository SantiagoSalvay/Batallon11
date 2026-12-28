import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Circle, X } from 'lucide-react';
import { api } from '../../services/api.js';
import { DeleteDialog, ListState, Notice } from './AdminUi.jsx';
import {
  changedItems,
  countMarks,
  markOf,
  matchesName,
  pruneEdits,
  resolveConflict,
  saturdaysUntil,
  toEntries,
  toggle,
} from './attendance.js';
import { errorMessage } from './useAdminSection.js';

const MARKS = {
  true: { label: 'Presente', Icon: Check },
  false: { label: 'Ausente', Icon: X },
  null: { label: 'Sin marcar', Icon: Circle },
};
const labelOf = (mark, taken) => (mark === null && taken ? 'Sin registro ese día' : MARKS[mark].label);
const nameOf = (item) => `${item.firstName} ${item.lastName}`;
const formatMoment = (d) => new Date(d).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short', hourCycle: 'h23' });

function Row({ item, mark, taken, onToggle }) {
  const { Icon } = MARKS[mark];
  return (
    <li>
      <button type="button" aria-pressed={mark === true} onClick={onToggle} className="panel-lista" data-marca={String(mark)}>
        <span className="max-w-full flex-1">
          <span className="block text-lg font-bold leading-snug">{nameOf(item)}</span>
          <span className="text-sm">{item.age} años</span>
        </span>
        <span className="ml-auto flex items-center gap-2 text-sm font-bold">
          <span className="max-w-24 text-right leading-tight">{labelOf(mark, taken)}</span>
          <span className="panel-lista-icono">
            <Icon className="h-5 w-5" strokeWidth={3} aria-hidden="true" />
          </span>
        </span>
      </button>
    </li>
  );
}

function ConflictNotice({ conflict, edits, onDiscard }) {
  const { list, byOther, gone } = conflict;
  const different = changedItems(list, edits);
  return (
    <div role="alert" className="panel-aviso panel-aviso-error flex-col">
      <p>
        {byOther
          ? `${list.savedBy ?? 'Otra persona'} guardó esta lista mientras marcabas. No se pisó nada.`
          : 'Cambió quiénes integran esta lista mientras marcabas. Todavía no se guardó.'}
      </p>
      {gone.length > 0 && <p>Ya no están en la lista: {gone.map(nameOf).join(', ')}.</p>}
      {byOther && <p>Los que no habías tocado quedan como los guardó esa persona.</p>}
      {different.length > 0 && (
        <>
          <p>Tus marcas que no coinciden con lo guardado:</p>
          <ul className="list-disc space-y-1 pl-5">
            {different.map((item) => (
              <li key={item.id}>
                {nameOf(item)}: vos, {labelOf(markOf(item, edits)).toLowerCase()}; guardado,{' '}
                {labelOf(item.present, list.taken).toLowerCase()}
              </li>
            ))}
          </ul>
          <p>Para dejar las tuyas, revisá la lista y tocá “Guardar con mis marcas”.</p>
          <button type="button" onClick={onDiscard} className="panel-accion !min-h-12 !flex-none bg-white">
            Descartar las mías y dejar lo guardado
          </button>
        </>
      )}
    </div>
  );
}

/** Tomar lista de un sábado. Montar con `key={stageSlug}`. */
export default function TakeAttendance({ stageSlug, guard, onDirty }) {
  const [date, setDate] = useState(null);
  const [lastSaturday, setLastSaturday] = useState(null);
  const [list, setList] = useState(null);
  const [edits, setEdits] = useState({});
  const [status, setStatus] = useState('idle'); // idle | saving | failed
  const [failedLoad, setFailedLoad] = useState(false);
  const [error, setError] = useState(null);
  const [conflict, setConflict] = useState(null);
  const [toConfirm, setToConfirm] = useState(null);
  const [text, setText] = useState('');
  // Cada carga invalida las respuestas de la fecha anterior.
  const turn = useRef(0);
  const summary = useRef(null);

  const load = useCallback(async () => {
    turn.current += 1;
    const mine = turn.current;
    setFailedLoad(false);
    setList(null);
    setEdits({});
    setConflict(null);
    setError(null);
    setStatus('idle');
    try {
      const { data } = await api.get('/attendance', { params: { stageSlug, ...(date && { date }) } });
      if (mine !== turn.current) return;
      setList(data);
      setLastSaturday(data.lastSaturday);
    } catch {
      if (mine === turn.current) setFailedLoad(true);
    }
  }, [stageSlug, date]);

  useEffect(() => {
    load();
    return () => {
      turn.current += 1;
    };
  }, [load]);

  const dirty = Boolean(list) && changedItems(list, edits).length > 0;
  useEffect(() => {
    onDirty(dirty);
    return () => onDirty(false);
  }, [dirty, onDirty]);

  const send = async () => {
    const mine = turn.current;
    const entries = toEntries(list, edits);
    setStatus('saving');
    setError(null);
    setConflict(null);
    try {
      // Con mala señal un pedido puede colgarse: a los 20 s se avisa y se puede reintentar.
      const { data } = await api.put(
        '/attendance',
        { stageSlug, date: list.date, version: list.version, entries },
        { timeout: 20000 }
      );
      if (mine !== turn.current) return;
      setList(data);
      // Lo que se tocó mientras guardaba sigue pendiente.
      setEdits((now) => pruneEdits(data, now));
      setStatus('idle');
    } catch (err) {
      if (mine !== turn.current) return;
      const { code, current } = err.response?.data ?? {};
      if (code === 'CONFLICT' && current) {
        const result = resolveConflict({ list, edits, entries, current });
        setList(current);
        setEdits((now) => pruneEdits(current, now));
        setStatus('idle');
        if (!result.saved) {
          setConflict(result);
          summary.current?.focus({ preventScroll: true });
          summary.current?.scrollIntoView({ block: 'center' });
        }
        return;
      }
      setStatus('failed');
      setError(errorMessage(err, 'No se pudo guardar.'));
    }
  };

  const counts = list && countMarks(list, edits);
  const idle = status !== 'saving' && counts?.total > 0 && (dirty || !list.taken);

  const save = () => {
    if (!idle) return;
    if (list.taken || !counts.unmarked || status === 'failed') {
      send();
      return;
    }
    setToConfirm({
      title: counts.present
        ? `¿Guardar con ${counts.present} de ${counts.total} presentes?`
        : '¿Guardar sin nadie presente?',
      text:
        counts.unmarked === 1
          ? 'Queda 1 sin marcar. Se va a guardar como ausente:'
          : `Quedan ${counts.unmarked} sin marcar. Se van a guardar como ausentes:`,
      list: list.items.filter((item) => markOf(item, edits) === null).map(nameOf),
      confirmLabel: 'Sí, guardar',
      cancelLabel: 'Seguir marcando',
      safe: true,
      // Sin esperarla: el estado y los errores se muestran en la barra, no en el diálogo.
      run: () => {
        send();
      },
    });
  };

  const state = () => {
    if (status === 'saving') return 'Guardando…';
    if (status === 'failed') return 'No se guardó. Tus marcas siguen acá.';
    if (dirty) return 'Hay cambios sin guardar';
    if (!list.taken) return 'No se tomó lista ese día';
    return `Lista guardada${list.savedAt ? ` el ${formatMoment(list.savedAt)}` : ''}${list.savedBy ? ` por ${list.savedBy}` : ''}`;
  };

  const saveLabel = () => {
    if (status === 'saving') return 'Guardando…';
    if (status === 'failed') return 'Probar de nuevo';
    if (list.taken && !dirty) return 'Ya está guardada';
    return conflict && dirty ? 'Guardar con mis marcas' : 'Guardar asistencia';
  };

  const visible = list?.items.filter((item) => matchesName(item, text));

  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-3 letra:grid-cols-1">
        <div>
          <label className="panel-label" htmlFor="asistencia-sabado">Sábado</label>
          <select
            id="asistencia-sabado"
            className="panel-field !px-2.5"
            disabled={!lastSaturday}
            value={date ?? lastSaturday ?? ''}
            onChange={(e) => {
              const { value } = e.target;
              guard(() => setDate(value));
            }}
          >
            {lastSaturday ? (
              saturdaysUntil(lastSaturday).map((d) => <option key={d} value={d}>{d.split('-').reverse().join('/')}</option>)
            ) : (
              <option value="">Cargando…</option>
            )}
          </select>
        </div>
        <div>
          <label className="panel-label" htmlFor="asistencia-buscar">Buscar nombre</label>
          <input
            id="asistencia-buscar"
            type="search"
            autoComplete="off"
            className="panel-field"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </div>
      </div>

      <div ref={summary} tabIndex={-1} className="!outline-none">
        {conflict && (
          <ConflictNotice
            conflict={conflict}
            edits={edits}
            onDiscard={() => {
              setEdits({});
              setConflict(null);
              summary.current.focus({ preventScroll: true });
            }}
          />
        )}
        {list && !list.taken && list.items.length > 0 && (
          <p className="panel-vacio mb-4 !p-4 text-slate-700">
            <strong className="text-petrol-900">No se tomó lista ese día.</strong> Tocá el
            nombre de cada uno que vino. Si te equivocás, tocalo otra vez y queda ausente.
          </p>
        )}
      </div>

      <ListState
        items={list?.items}
        failed={failedLoad}
        load={load}
        emptyTitle="No hay nadie en esta lista"
        emptyText="Aparecen los chicos activos de la etapa que ya estaban anotados ese sábado."
      >
        {list && (
          <>
            {visible.length === 0 && <p className="panel-vacio text-slate-700">Nadie coincide con la búsqueda.</p>}
            <ul className="space-y-2">
              {visible.map((item) => (
                <Row
                  key={item.id}
                  item={item}
                  mark={markOf(item, edits)}
                  taken={list.taken}
                  onToggle={() => setEdits((now) => toggle(item, now))}
                />
              ))}
            </ul>
            <div className="panel-barra letra:static">
              {error && <Notice type="error">{error}</Notice>}
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                <p role="status" className="min-w-0 leading-snug">
                  <strong className="block text-petrol-900 sm:text-lg">
                    {counts.present} de {counts.total} presentes
                    {counts.unmarked > 0 && `, ${counts.unmarked} ${list.taken ? 'sin registro' : 'sin marcar'}`}
                  </strong>
                  <span className="text-sm font-semibold text-slate-700">{state()}</span>
                </p>
                {/* aria-disabled y no disabled: al terminar de guardar, el foco no se pierde. */}
                <button type="button" onClick={save} aria-disabled={!idle} className="panel-guardar">
                  {saveLabel()}
                </button>
              </div>
            </div>
          </>
        )}
      </ListState>
      <DeleteDialog target={toConfirm} onClose={() => setToConfirm(null)} />
    </>
  );
}
