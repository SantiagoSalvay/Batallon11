import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { api } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { LOCAL_STAGES, localStageBySlug } from '../../lib/stages.js';
import { glowColorForStage, logoForStage } from '../../lib/stageAssets.js';
import AdminPageHeader from '../../components/admin/AdminPageHeader.jsx';
import ChildDetail from '../../components/admin/ChildDetail.jsx';
import PeopleTabs from '../../components/admin/PeopleTabs.jsx';
import PrintChildren from '../../components/admin/PrintChildren.jsx';
import { DeleteDialog, ListState, Notice } from '../../components/admin/AdminUi.jsx';
import { ChildPills, fullName, Phone, responsibleText, stageName } from '../../components/admin/ChildInfo.jsx';
import { NoStage } from '../../components/admin/StageScope.jsx';
import { matchesName } from '../../components/admin/attendance.js';

// Designar animadores, y volver atrás.
const MOVES = {
  baqueanos: { to: 'soles', label: 'Pasar a Soles' },
  soles: { to: 'baqueanos', label: 'Devolver a Baqueanos' },
};
const MAX_MOVE = 200;

const SOLES = 'soles';
const STAGE_WINDOWS = LOCAL_STAGES.filter((s) => s.slug !== SOLES);
const OTHER_LISTS = [
  ['', 'Todas'],
  ['none', 'Sin etapa'],
  [SOLES, 'Soles'],
];

/** Una ventana por etapa. Soles va aparte: nadie entra por edad, los elige el ADMIN. */
function StageWindows({ selected, counts, onSelect }) {
  const count = (slug) => counts?.[slug] ?? 0;
  return (
    <div role="group" aria-label="Etapa" className="mb-5">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {STAGE_WINDOWS.map((s) => (
          <button
            key={s.slug}
            type="button"
            aria-pressed={selected === s.slug}
            onClick={() => onSelect(s.slug)}
            className="panel-etapa !text-sm"
            style={{ borderTopColor: glowColorForStage(s) }}
          >
            <img src={logoForStage(s)} alt="" className="h-12 w-12 object-contain" />
            {s.name}
            <span className="font-normal">
              {counts ? `${count(s.slug)} ${count(s.slug) === 1 ? 'persona' : 'personas'}` : '…'}
            </span>
          </button>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {OTHER_LISTS.map(([slug, label]) => (
          <button
            key={label}
            type="button"
            aria-pressed={selected === slug}
            onClick={() => onSelect(slug)}
            className="panel-accion"
          >
            {label}
            {counts && slug && ` (${count(slug)})`}
          </button>
        ))}
      </div>
    </div>
  );
}

function ChildRow({ child, showStage, checked, onCheck }) {
  return (
    <li className="public-card relative flex rounded-md">
      {onCheck && (
        <label className="relative z-10 grid w-14 shrink-0 cursor-pointer place-items-center border-r border-slate-200">
          <span className="sr-only">Elegir a {fullName(child)}</span>
          <input type="checkbox" className="h-6 w-6" checked={checked} onChange={onCheck} />
        </label>
      )}
      <div className="min-w-0 flex-1 p-3 sm:p-4">
        <div className="gap-x-6 sm:grid sm:grid-cols-2">
          <div className="min-w-0">
            <Link
              to={`?ficha=${child.id}`}
              data-ficha={child.id}
              className="inline-flex min-h-12 items-center text-lg font-bold text-petrol-600 underline underline-offset-4 after:absolute after:inset-0 [overflow-wrap:anywhere]"
            >
              {fullName(child)}
            </Link>
            <p className="text-slate-700">
              {child.age} años
              {showStage && child.stageSlug && `, ${stageName(child.stageSlug)}`}
            </p>
          </div>
          <div className="mt-1 min-w-0 text-slate-700 sm:mt-2">
            <p className="[overflow-wrap:anywhere]">{responsibleText(child)}</p>
            <Phone number={child.responsible.phone} of={fullName(child.responsible)} />
          </div>
        </div>
        <ChildPills child={child} />
      </div>
    </li>
  );
}

/** La ficha abierta vive en la URL (?ficha=ID); los nombres que se buscan no salen de la pantalla. */
export default function ChildrenAdmin() {
  const { user } = useAuth();
  const isAdmin = user.role === 'ADMIN';
  const [params, setParams] = useSearchParams();
  const ficha = params.get('ficha');
  const [filter, setFilter] = useState({ stageSlug: '', status: 'active' });
  const [result, setResult] = useState(null);
  const [counts, setCounts] = useState(null);
  const [failed, setFailed] = useState(false);
  const [text, setText] = useState('');
  const [picked, setPicked] = useState([]);
  const [toConfirm, setToConfirm] = useState(null);
  const [notice, setNotice] = useState(null);
  const [error, setError] = useState(null);
  const turn = useRef(0);
  const summary = useRef(null);
  const lastFicha = useRef(null);

  const load = useCallback(async () => {
    turn.current += 1;
    const mine = turn.current;
    setFailed(false);
    try {
      const { stageSlug, status } = filter;
      const { data } = await api.post(
        '/children/search',
        isAdmin ? { status, ...(stageSlug && { stageSlug }) } : {}
      );
      if (mine !== turn.current) return;
      setResult(data);
      setCounts(data.counts);
    } catch {
      if (mine === turn.current) setFailed(true);
    }
  }, [filter, isAdmin]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (ficha) {
      lastFicha.current = ficha;
      setNotice(null);
      return undefined;
    }
    if (!lastFicha.current) return undefined;
    // Un cuadro después: AdminLayout sube la página al cambiar la URL y taparía el foco.
    const frame = requestAnimationFrame(() => {
      const link = document.querySelector(`[data-ficha="${CSS.escape(lastFicha.current)}"]`);
      link?.scrollIntoView({ block: 'center' });
      (link ?? summary.current)?.focus({ preventScroll: true });
      lastFicha.current = null;
    });
    return () => cancelAnimationFrame(frame);
  }, [ficha]);

  if (!isAdmin && !localStageBySlug(user.stageSlug)) return <NoStage />;

  const close = () => setParams({}, { replace: true });

  if (ficha) {
    return (
      <ChildDetail
        key={ficha}
        id={ficha}
        isAdmin={isAdmin}
        onClose={close}
        onChanged={load}
        onDeleted={() => {
          setNotice('Se eliminaron la persona y todos sus datos.');
          setResult(null);
          load();
          close();
        }}
      />
    );
  }

  const changeFilter = (change) => {
    setFilter((prev) => ({ ...prev, ...change }));
    setResult(null);
    setPicked([]);
    setNotice(null);
    setError(null);
  };

  const active = filter.status === 'active';
  const move = isAdmin && active ? MOVES[filter.stageSlug] : null;
  const visible = result?.items.filter((c) => matchesName(c, text));
  const chosen = result?.items.filter((c) => picked.includes(c.id)) ?? [];

  const togglePick = (id) =>
    setPicked((prev) => (prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]));

  const askMove = () =>
    setToConfirm({
      title: `¿${move.label}?`,
      text: `${chosen.length === 1 ? 'Cambia de etapa 1 persona' : `Cambian de etapa ${chosen.length} personas`}. Es solo la etapa: no les da acceso al panel.`,
      list: chosen.map(fullName),
      confirmLabel: `Sí, ${move.label.toLowerCase().replace('soles', 'Soles').replace('baqueanos', 'Baqueanos')}`,
      busyLabel: 'Guardando…',
      failText: 'No se pudo cambiar la etapa.',
      safe: true,
      run: () => api.put('/children/stage', { ids: chosen.map((c) => c.id), stageSlug: move.to }),
      onDone: async () => {
        setNotice(`Listo: ${chosen.length === 1 ? '1 persona pasó' : `${chosen.length} personas pasaron`} a ${stageName(move.to)}.`);
        setPicked([]);
        await load();
        summary.current?.focus();
      },
    });

  const printTitle = () => {
    if (!isAdmin) return stageName(user.stageSlug);
    if (!filter.stageSlug) return 'Todas las etapas';
    return filter.stageSlug === 'none' ? 'Sin etapa' : stageName(filter.stageSlug);
  };

  return (
    <>
      <PeopleTabs />
      <AdminPageHeader
        title={isAdmin ? 'Chicos' : 'Mis chicos'}
        description={
          isAdmin
            ? 'Cada persona aparece en la ventana de su etapa. Tocá un nombre para ver su ficha.'
            : `${stageName(user.stageSlug)}. Tocá un nombre para ver sus contactos y su salud.`
        }
        actions={active && result?.items.length > 0 && (
          <PrintChildren stageSlug={isAdmin ? filter.stageSlug : ''} title={printTitle()} onError={setError} />
        )}
      />
      {isAdmin && (
        <StageWindows
          selected={filter.stageSlug}
          counts={counts}
          onSelect={(stageSlug) => changeFilter({ stageSlug })}
        />
      )}
      <div className={`mb-4 grid gap-3 ${isAdmin ? 'sm:grid-cols-2' : 'max-w-xl'}`}>
        {isAdmin && (
          <div>
            <label className="panel-label" htmlFor="chicos-estado">Estado</label>
            <select
              id="chicos-estado"
              className="panel-field"
              value={filter.status}
              onChange={(e) => {
                setCounts(null);
                changeFilter({ status: e.target.value });
              }}
            >
              <option value="active">Activos</option>
              <option value="inactive">Dados de baja</option>
            </select>
          </div>
        )}
        <div>
          <label className="panel-label" htmlFor="chicos-buscar">Buscar por nombre</label>
          <input
            id="chicos-buscar"
            type="search"
            autoComplete="off"
            className="panel-field"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </div>
      </div>
      <div ref={summary} tabIndex={-1} className="!outline-none">
        {notice && <Notice>{notice}</Notice>}
        {error && <Notice type="error">{error}</Notice>}
        <p role="status" className="mb-4 min-h-6 font-semibold text-slate-700">
          {!failed && visible && `${visible.length} ${visible.length === 1 ? 'persona' : 'personas'}`}
          {!failed && result?.total > result?.items.length && `. Se muestran las primeras ${result.items.length} de ${result.total}: filtrá por etapa.`}
        </p>
      </div>
      <ListState
        items={result?.items}
        failed={failed}
        load={load}
        emptyTitle={active ? 'Todavía no hay nadie acá' : 'No hay nadie dado de baja'}
        emptyText={active ? 'Cuando una familia anote a alguien, va a aparecer en esta lista.' : 'Acá quedan los que dejaron de venir.'}
      >
        {visible?.length === 0 && <p className="panel-vacio text-slate-700">Nadie coincide con la búsqueda.</p>}
        <ul className="space-y-3">
          {visible?.map((c) => (
            <ChildRow
              key={c.id}
              child={c}
              showStage={isAdmin}
              checked={picked.includes(c.id)}
              onCheck={move && (() => togglePick(c.id))}
            />
          ))}
        </ul>
        {move && (
          <div className="panel-barra flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p role="status" className="font-semibold text-slate-700">
              {chosen.length === 0 && 'Marcá a quiénes querés cambiar de etapa'}
              {chosen.length > 0 && `${chosen.length} ${chosen.length === 1 ? 'elegida' : 'elegidas'}`}
              {chosen.length > MAX_MOVE && `. Hasta ${MAX_MOVE} por vez`}
            </p>
            <button
              type="button"
              aria-disabled={!chosen.length || chosen.length > MAX_MOVE}
              onClick={() => chosen.length > 0 && chosen.length <= MAX_MOVE && askMove()}
              className="panel-guardar"
            >
              {move.label}
            </button>
          </div>
        )}
      </ListState>
      <DeleteDialog target={toConfirm} onClose={() => setToConfirm(null)} onDeleted={toConfirm?.onDone} />
    </>
  );
}
