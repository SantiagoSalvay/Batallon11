import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { api } from '../../services/api.js';
import { DeleteDialog, ListState, Notice } from './AdminUi.jsx';
import { fullName, stageName } from './ChildInfo.jsx';
import DniPhoto from './DniPhoto.jsx';
import { Group } from './MemberDetail.jsx';
import { formatBirthDate, formatDate, formatDni } from './memberFormat.js';
import { errorMessage } from './useAdminSection.js';
import { autoText, RETRY_REASONS, statusText } from './verification.js';

function Automatic({ result, diffs }) {
  const { label, detail, style } = autoText(result, diffs);
  return (
    <section className="public-card rounded-lg p-4 sm:p-6">
      <h2 className="font-serif text-xl font-bold text-petrol-900">Resultado automático</h2>
      <p className="mt-3"><span className={`panel-estado !text-base ${style}`}>{label}</span></p>
      <p className="mt-2 text-slate-700">{detail}</p>
      <p className="mt-2 text-sm text-slate-600">
        Es una ayuda, no una prueba: el código se puede falsificar y no demuestra que la persona sea quien dice. Decidís vos.
      </p>
    </section>
  );
}

function Children({ items }) {
  return (
    <section className="public-card rounded-lg p-4 sm:p-6">
      <h2 className="font-serif text-xl font-bold text-petrol-900">Personas que anotó</h2>
      {items.length === 0 && <p className="mt-2 text-slate-700">Todavía no anotó a nadie.</p>}
      <ul className="mt-2 space-y-1 text-slate-700">
        {items.map((c) => <li key={c.id}><strong>{fullName(c)}</strong>, {c.age} años, {stageName(c.stageSlug)}</li>)}
      </ul>
    </section>
  );
}

/** Verificación de una cuenta. Montar con `key={id}`. */
export default function VerificationDetail({ id, onClose, onDecided }) {
  const url = `/verifications/${encodeURIComponent(id)}`;
  const [item, setItem] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [photoReady, setPhotoReady] = useState(false);
  const [reason, setReason] = useState('');
  const [seen, setSeen] = useState(false);
  const [toConfirm, setToConfirm] = useState(null);
  const heading = useRef(null);
  const alertBox = useRef(null);

  const load = useCallback(async () => {
    setLoadError(null);
    setPhotoReady(false);
    setSeen(false);
    setReason('');
    try {
      const { data } = await api.get(url);
      setItem(data);
    } catch (err) {
      setLoadError(err.response?.status === 404 ? 'missing' : 'failed');
    }
  }, [url]);

  useEffect(() => {
    load();
  }, [load]);

  const missing = loadError === 'missing';
  const name = item && fullName(item.account);
  const title = missing ? 'No encontramos esta cuenta' : name || 'Verificación';

  useEffect(() => {
    heading.current.focus({ preventScroll: true });
  }, [title]);

  useEffect(() => {
    if (error) alertBox.current?.focus();
  }, [error]);

  /** Nunca lanza: el error se muestra en la pantalla, que después de un 409 ya tiene lo último. */
  const decide = async (action, body, message) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.post(`${url}/${action}`, { version: item.version, ...body });
    } catch (err) {
      const conflict = err.response?.data?.code === 'CONFLICT';
      if (conflict) {
        await load();
        window.dispatchEvent(new Event('b11:verificaciones'));
      }
      setError(
        conflict
          ? 'Esta cuenta cambió mientras la mirabas: la familia mandó otra cosa o ya decidió otra persona. No se guardó tu decisión. Acá está lo último: revisala de nuevo.'
          : errorMessage(err, 'No se pudo guardar la decisión.')
      );
      setBusy(false);
      return;
    }
    window.dispatchEvent(new Event('b11:verificaciones'));
    onDecided(message);
  };

  const inReview = item?.status === 'EN_REVISION' && item.hasPhoto;
  const verified = item?.status === 'VERIFICADA';

  return (
    <>
      <button
        type="button"
        onClick={onClose}
        className="mb-4 inline-flex min-h-12 items-center gap-2 font-semibold text-petrol-600 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Volver a Por verificar
      </button>
      <h1 key={title} ref={heading} tabIndex={-1} className="public-title mb-4 !outline-none [overflow-wrap:anywhere]">
        {title}
      </h1>
      <div ref={alertBox} tabIndex={-1} className="!outline-none">
        {error && <Notice type="error">{error}</Notice>}
      </div>
      {missing ? (
        <p className="panel-vacio text-slate-700">Puede que la cuenta ya se haya eliminado.</p>
      ) : (
        <ListState items={item} failed={loadError === 'failed'} load={load}>
          {item && (
            <div className="space-y-4">
              <p className="text-lg font-semibold text-slate-700">{statusText(item)}.</p>
              {item.changedAt && !verified && (
                <p className="panel-vacio !p-4 text-slate-700">
                  <strong className="text-petrol-900">Cambió sus datos después de verificarse</strong>, el{' '}
                  {formatDate(item.changedAt)}. Hay que verificarla de nuevo. Los chicos ya aprobados siguen en las listas.
                </p>
              )}
              <div className={`grid gap-4 ${inReview ? 'lg:grid-cols-2' : ''}`}>
                {inReview && (
                  <section className="public-card rounded-lg p-4 sm:p-6">
                    <h2 className="mb-3 font-serif text-xl font-bold text-petrol-900">Foto del DNI</h2>
                    <DniPhoto key={item.version} userId={id} name={name} onReady={setPhotoReady} />
                    <p className="text-sm text-slate-600">
                      La foto se borra apenas decidas.
                      {item.expiresAt && ` Si nadie decide, se borra sola el ${formatDate(item.expiresAt)}.`}
                    </p>
                  </section>
                )}
                <div className="space-y-4">
                  <Group
                    title="Datos cargados"
                    rows={[
                      ['Nombre', item.account.firstName],
                      ['Apellido', item.account.lastName],
                      ['DNI', formatDni(item.account.dni)],
                      ['Fecha de nacimiento', `${formatBirthDate(item.account.birthDate)} (${item.account.age} años)`],
                    ]}
                  />
                  {inReview && <Automatic result={item.autoResult} diffs={item.autoDiffs} />}
                </div>
              </div>
              <Children items={item.children} />

              {inReview && (
                <section className="public-card rounded-lg p-4 sm:p-6">
                  <h2 className="font-serif text-xl font-bold text-petrol-900">Decidir con la foto</h2>
                  <button
                    type="button"
                    aria-disabled={busy || !photoReady}
                    onClick={() =>
                      photoReady &&
                      !busy &&
                      setToConfirm({
                        title: `¿Aprobar a ${name}?`,
                        text: `${item.autoResult === 'COINCIDE' ? '' : `Resultado automático: ${autoText(item.autoResult).label.toLowerCase()}. `}La foto se borra y las personas que anotó pasan a verse en las listas de su etapa.`,
                        confirmLabel: 'Sí, aprobar',
                        busyLabel: 'Guardando…',
                        cancelLabel: 'Seguir mirando',
                        safe: true,
                        run: () => decide('approve', {}, `${name}: cuenta verificada. La foto se borró.`),
                      })
                    }
                    className="panel-guardar mt-4"
                  >
                    {photoReady ? 'Aprobar' : 'Aprobar (esperando la foto)'}
                  </button>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (busy) return;
                      setToConfirm({
                        title: `¿Pedirle otra foto a ${name}?`,
                        text: 'La foto que mandó se borra y la familia ve que tiene que mandar otra.',
                        confirmLabel: 'Sí, pedir otra',
                        busyLabel: 'Guardando…',
                        cancelLabel: 'Seguir mirando',
                        safe: true,
                        run: () => decide('retry', { reason }, `Se le pidió otra foto a ${name}. La anterior se borró.`),
                      });
                    }}
                    className="mt-6 flex flex-col gap-3 border-t border-slate-200 pt-4 sm:flex-row sm:items-end"
                  >
                    <div className="sm:w-80">
                      <label className="panel-label" htmlFor="motivo-foto">Motivo para pedir otra</label>
                      <select id="motivo-foto" required className="panel-field" value={reason} onChange={(e) => setReason(e.target.value)}>
                        <option value="" disabled>Elegí un motivo</option>
                        {RETRY_REASONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                      </select>
                    </div>
                    <button type="submit" aria-disabled={busy} className="panel-accion !min-h-12">Pedir otra foto</button>
                  </form>
                </section>
              )}

              {!verified && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    decide('in-person', { confirmed: true }, `${name}: cuenta verificada en persona.`);
                  }}
                  className="public-card rounded-lg p-4 sm:p-6"
                >
                  <h2 className="font-serif text-xl font-bold text-petrol-900">Verificar en persona</h2>
                  <label className="panel-opcion mt-4 text-slate-700 letra:flex-wrap">
                    <input type="checkbox" required checked={seen} onChange={(e) => setSeen(e.target.checked)} />
                    <span className="min-w-0 [overflow-wrap:anywhere]">Vi el DNI de {name} y coincide con los datos cargados.</span>
                  </label>
                  {item.hasPhoto && <p className="mt-2 text-sm text-slate-600">La foto que mandó también se borra.</p>}
                  <button type="submit" aria-disabled={busy} className="panel-accion mt-4 !min-h-12">Verificado en persona</button>
                </form>
              )}
            </div>
          )}
        </ListState>
      )}
      <DeleteDialog target={toConfirm} onClose={() => setToConfirm(null)} />
    </>
  );
}
