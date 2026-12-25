import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ArrowLeft, Trash2, UserMinus } from 'lucide-react';
import { api } from '../../services/api.js';
import { LOCAL_STAGES } from '../../lib/stages.js';
import { DeleteDialog, ListState, Notice } from './AdminUi.jsx';
import { ChildPills, fullName, Phone, responsibleText, stageName } from './ChildInfo.jsx';
import { Group } from './MemberDetail.jsx';
import { formatBirthDate, formatDate, formatDni, photoConsent } from './memberFormat.js';
import { errorMessage } from './useAdminSection.js';

const QUESTIONS = [
  ['allergies', 'Alergias'],
  ['conditions', 'Enfermedades o condiciones'],
  ['medication', 'Medicación, dosis y horario'],
  ['diet', 'Restricciones alimentarias'],
];
const EXTRAS = [
  ['emergencyInstructions', 'Qué hacer en una emergencia'],
  ['insurance', 'Obra social'],
  ['insuranceNumber', 'Número de afiliado'],
  ['notes', 'Otras observaciones'],
];
const ANSWERS = { NO: 'No tiene', TALK: 'Prefiere hablarlo en persona' };
const paragraph = (text) => <span className="whitespace-pre-line">{text}</span>;

function Health({ child }) {
  const { health, healthUpdatedAt } = child;
  if (!health) {
    return (
      <Notice type="error">
        {healthUpdatedAt
          ? 'No se pudo leer la ficha de salud. Consultá con la familia.'
          : 'Sin ficha de salud: la familia todavía no la completó. No quiere decir que no tenga nada: consultale.'}
      </Notice>
    );
  }
  return (
    <Group
      title="Salud"
      rows={[
        ...QUESTIONS.map(([key, label]) => [label, ANSWERS[health[key].answer] ?? paragraph(`Sí: ${health[key].detail}`)]),
        ...EXTRAS.map(([key, label]) => [label, health[key] ? paragraph(health[key]) : 'Sin completar']),
        ['Última actualización', formatDate(healthUpdatedAt)],
      ]}
    />
  );
}

function StageForm({ child, onDone }) {
  const [slug, setSlug] = useState(child.suggestedStageSlug ?? child.stageSlug ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const same = slug === (child.stageSlug ?? '');

  const submit = async (e) => {
    e.preventDefault();
    if (busy || same) return;
    setBusy(true);
    setError(null);
    try {
      await api.put('/children/stage', { ids: [child.id], stageSlug: slug || null });
    } catch (err) {
      setError(errorMessage(err, 'No se pudo cambiar la etapa.'));
      setBusy(false);
      return;
    }
    await onDone(`Ahora está en: ${stageName(slug)}.`);
  };

  return (
    <form onSubmit={submit} className="public-card rounded-lg p-4 sm:p-6">
      <h2 className="font-serif text-xl font-bold text-petrol-900">Etapa</h2>
      <p className="mt-2 text-slate-700">
        Está en: <strong>{stageName(child.stageSlug)}</strong>.
        {child.suggestedStageSlug && ` Por edad le corresponde ${stageName(child.suggestedStageSlug)}.`}
      </p>
      {error && <div className="mt-4"><Notice type="error">{error}</Notice></div>}
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="sm:w-72">
          <label className="panel-label" htmlFor="chico-etapa">Pasar a</label>
          <select id="chico-etapa" className="panel-field" value={slug} onChange={(e) => setSlug(e.target.value)}>
            {LOCAL_STAGES.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}
            <option value="">Sin etapa</option>
          </select>
        </div>
        <button type="submit" aria-disabled={busy || same} className="panel-guardar">
          {busy ? 'Guardando…' : 'Cambiar etapa'}
        </button>
      </div>
    </form>
  );
}

/** Ficha de un chico, sin la dirección. Montar con `key={id}`. */
export default function ChildDetail({ id, isAdmin, onClose, onChanged, onDeleted }) {
  const url = `/children/${encodeURIComponent(id)}`;
  const [child, setChild] = useState(null);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [toConfirm, setToConfirm] = useState(null);
  const heading = useRef(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const { data } = await api.get(url);
      setChild(data);
    } catch (err) {
      setError(err.response?.status === 404 ? 'missing' : 'failed');
    }
  }, [url]);

  useEffect(() => {
    load();
  }, [load]);

  const missing = error === 'missing';
  const name = child && fullName(child);
  const title = missing ? 'No encontramos a esta persona' : name || 'Ficha';

  useEffect(() => {
    heading.current.focus({ preventScroll: true });
  }, [title]);

  const done = async (message) => {
    setNotice(message);
    onChanged();
    await load();
    heading.current?.focus();
  };

  return (
    <>
      <button
        type="button"
        onClick={onClose}
        className="mb-4 inline-flex min-h-12 items-center gap-2 font-semibold text-petrol-600 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Volver a la lista
      </button>
      <h1 key={title} ref={heading} tabIndex={-1} className="public-title mb-3 !outline-none [overflow-wrap:anywhere]">
        {title}
      </h1>
      {missing ? (
        <p className="panel-vacio text-slate-700">Puede que lo hayan dado de baja o que ya no esté en esta etapa.</p>
      ) : (
        <ListState items={child} failed={error === 'failed'} load={load}>
          {child && (
            <div className="space-y-4">
              <p className="text-lg text-slate-700">{child.age} años, {stageName(child.stageSlug)}</p>
              <ChildPills child={child} />
              {notice && <Notice>{notice}</Notice>}
              <Health child={child} />
              <Group
                title="Contactos"
                rows={[
                  [child.isSelf ? 'Contacto' : 'Adulto responsable', responsibleText(child)],
                  ['Celular', <Phone key="r" number={child.responsible.phone} of={fullName(child.responsible)} />],
                  ['Email', child.responsible.email],
                  ...(child.emergency
                    ? [
                        ['En una emergencia, además', `${child.emergency.name} (${child.emergency.relationship})`],
                        ['Celular de emergencia', <Phone key="e" number={child.emergency.phone} of={child.emergency.name} />],
                      ]
                    : [['Otro contacto de emergencia', 'Sin completar']]),
                ]}
              />
              <Group
                title="Datos personales"
                rows={[
                  ['DNI', formatDni(child.dni)],
                  ['Fecha de nacimiento', `${formatBirthDate(child.birthDate)} (${child.age} años)`],
                  ['Publicación de fotos', photoConsent(child)],
                  ['Se anotó el', formatDate(child.createdAt)],
                ]}
              />
              {isAdmin && (
                <>
                  {child.approved === false && (
                    <p className="panel-vacio !p-4 text-slate-700">
                      <strong className="text-petrol-900">Sin verificar:</strong> falta comprobar el DNI del adulto de la
                      cuenta. Hasta entonces no aparece para los coordinadores, ni en la asistencia ni en la planilla.
                    </p>
                  )}
                  {child.possibleDuplicate && (
                    <p className="panel-vacio !p-4 text-slate-700">
                      <strong className="text-petrol-900">Posible repetido:</strong> el mismo DNI está cargado también en
                      otra cuenta. Puede que lo hayan anotado los dos padres. La marca
                      se va cuando se elimina uno de los dos.
                    </p>
                  )}
                  {!child.deactivatedAt && <StageForm key={child.stageSlug} child={child} onDone={done} />}
                  <div className="flex flex-col gap-3 sm:flex-row">
                    <Link to={`/admin/registrados?ficha=${child.familyId}`} className="panel-accion !min-h-12 bg-white">
                      Ver la cuenta de la familia
                    </Link>
                    {!child.deactivatedAt && (
                      <button
                        type="button"
                        onClick={() =>
                          setToConfirm({
                            url: `${url}/deactivate`,
                            method: 'post',
                            title: `¿Dar de baja a ${name}?`,
                            text: 'Deja de aparecer en las listas y en la asistencia. Sus datos y su historial se conservan. Para volver a sumarlo, la familia lo anota de nuevo.',
                            confirmLabel: 'Sí, dar de baja',
                            busyLabel: 'Guardando…',
                            failText: 'No se pudo dar de baja.',
                            onDone: () => done('Quedó dado de baja.'),
                          })
                        }
                        className="panel-accion !min-h-12 bg-white"
                      >
                        <UserMinus className="h-4 w-4" aria-hidden="true" />
                        Dar de baja
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setToConfirm({
                          url,
                          title: `¿Eliminar a ${name} definitivamente?`,
                          text: 'Se borran sus datos, su ficha de salud y toda su asistencia. No se puede deshacer. Si solo dejó de venir, alcanza con darlo de baja.',
                          confirmLabel: 'Sí, eliminar definitivamente',
                          onDone: onDeleted,
                        })
                      }
                      className="panel-accion panel-accion-borrar !min-h-12 bg-white"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      Eliminar definitivamente
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </ListState>
      )}
      <DeleteDialog target={toConfirm} onClose={() => setToConfirm(null)} onDeleted={toConfirm?.onDone} />
    </>
  );
}
