import { useRef, useState } from 'react';
import { api } from '../../services/api.js';
import AdminPageHeader from '../../components/admin/AdminPageHeader.jsx';
import PeopleTabs from '../../components/admin/PeopleTabs.jsx';
import { DeleteDialog, ListState, Notice } from '../../components/admin/AdminUi.jsx';
import { errorMessage, useAdminList } from '../../components/admin/useAdminSection.js';
import { useUnsavedGuard } from '../../components/admin/useUnsavedGuard.js';
import { UNIFORMS_SOON, UNIFORMS_TEXT_MAX } from '../../lib/uniforms.js';

const formatMoment = (d) =>
  new Date(d).toLocaleString('es-AR', { dateStyle: 'long', timeStyle: 'short', hourCycle: 'h23' });

function UniformsForm({ settings }) {
  const [saved, setSaved] = useState(settings);
  const [enabled, setEnabled] = useState(settings.enabled);
  const [text, setText] = useState(settings.text);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const field = useRef(null);

  const dirty = enabled !== saved.enabled || text !== saved.text;
  const missingText = enabled && !text.trim();
  const { target, stay } = useUnsavedGuard(dirty, 'Hay cambios sin guardar. Si salís ahora, se pierden.');

  const change = (set, value) => {
    if (busy) return;
    setNotice(null);
    set(value);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (busy || !dirty) return;
    if (missingText) {
      field.current.focus();
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const { data } = await api.put('/uniforms/settings', { enabled, text });
      setSaved(data);
      setEnabled(data.enabled);
      setText(data.text);
      setNotice({
        type: 'ok',
        text: data.enabled
          ? 'Listo, se guardó. Las familias ya ven tu texto.'
          : 'Listo, se guardó. Las familias todavía no ven tu texto.',
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text:
          err.response?.data?.errors?.[0]?.message ??
          errorMessage(err, 'No se pudo guardar, pero lo que escribiste sigue acá.'),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <form onSubmit={submit} noValidate className="public-card max-w-3xl space-y-8 rounded-lg p-[min(1rem,5vw)] sm:p-7">
        <div>
          <p id="uniformes-seccion" className="panel-label">Sección Uniformes para las familias</p>
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            aria-labelledby="uniformes-seccion"
            aria-describedby="uniformes-seccion-ayuda"
            onClick={() => change(setEnabled, !enabled)}
            className="panel-accion !min-h-14 w-full !justify-start sm:w-fit"
          >
            <span
              aria-hidden="true"
              className={`flex h-8 w-14 shrink-0 items-center rounded-full p-1 ${enabled ? 'justify-end bg-emerald-700' : 'bg-slate-500'}`}
            >
              <span className="h-6 w-6 rounded-full bg-slate-50" />
            </span>
            <span className="text-lg letra:text-[min(1.25rem,9vw)]">{enabled ? 'Habilitada' : 'Deshabilitada'}</span>
          </button>
          <p id="uniformes-seccion-ayuda" className="mt-2 text-slate-700">
            {enabled ? 'Las familias ven el texto que escribas abajo.' : 'Las familias ven un aviso de “Próximamente”.'}{' '}
            Tocá el botón para cambiarlo y después guardá.
          </p>
        </div>

        <div>
          <label className="panel-label" htmlFor="uniformes-texto">Texto para las familias</label>
          <p id="uniformes-texto-ayuda" className="mb-2 text-slate-700">
            Contá cómo se piden y se pagan los uniformes. Sin texto no se puede habilitar la sección.
          </p>
          <textarea
            ref={field}
            id="uniformes-texto"
            rows={7}
            className="panel-field"
            maxLength={UNIFORMS_TEXT_MAX}
            readOnly={busy}
            value={text}
            onChange={(e) => change(setText, e.target.value)}
            aria-invalid={missingText}
            aria-describedby="uniformes-texto-ayuda uniformes-texto-error uniformes-texto-largo"
          />
          <p id="uniformes-texto-error" role="alert" className="font-semibold text-red-700">
            {missingText && 'Falta el texto. Escribilo acá para poder habilitar la sección.'}
          </p>
          <p id="uniformes-texto-largo" className="mt-1 text-slate-700">
            {text.length} de {UNIFORMS_TEXT_MAX} letras
          </p>
        </div>

        <section aria-labelledby="uniformes-vista">
          <h2 id="uniformes-vista" className="panel-label">Así lo van a ver las familias</h2>
          <p className="public-tint whitespace-pre-line rounded-md p-[min(1rem,5vw)] [overflow-wrap:anywhere]">
            {enabled && !missingText ? text.trim() : UNIFORMS_SOON}
          </p>
        </section>

        <div>
          {notice && <Notice type={notice.type}>{notice.text}</Notice>}
          <p role="status" className="mb-3 font-semibold text-petrol-900">
            {dirty ? 'Tenés cambios sin guardar.' : 'No hay cambios para guardar.'}
          </p>
          <button type="submit" aria-disabled={busy || !dirty} className="panel-guardar">
            {busy ? 'Guardando…' : 'Guardar cambios'}
          </button>
          <p className="mt-4 text-slate-700 [overflow-wrap:anywhere]">
            {saved.updatedAt
              ? `Último cambio: ${formatMoment(saved.updatedAt)}${saved.updatedBy ? `, por ${saved.updatedBy}` : ''}.`
              : 'Todavía nadie cambió esta sección.'}
          </p>
        </div>
      </form>
      <DeleteDialog target={target} onClose={stay} />
    </>
  );
}

export default function UniformsAdmin() {
  const { items: settings, failed, load } = useAdminList('/uniforms/settings');
  return (
    <>
      <PeopleTabs />
      <AdminPageHeader title="Uniformes" description="Lo que ven las familias en la sección Uniformes de Mi familia." />
      <ListState items={settings} failed={failed} load={load}>
        {settings && <UniformsForm settings={settings} />}
      </ListState>
    </>
  );
}
