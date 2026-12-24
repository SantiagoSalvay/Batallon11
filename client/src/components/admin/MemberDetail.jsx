import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, CameraOff, Trash2 } from 'lucide-react';
import { api } from '../../services/api.js';
import { DeleteDialog, ListState, Notice } from './AdminUi.jsx';
import { formatBirthDate, formatDni } from './memberFormat.js';

const formatDate = (d) => new Date(d).toLocaleDateString('es-AR', { dateStyle: 'long' });

const CONSENT_BY = { TITULAR: 'La propia persona', ADULTO: 'El adulto responsable' };
const dateOrMissing = (d) => (d ? formatDate(d) : 'Sin constancia');

function photoConsent({ photoConsentAt, photoConsentRevokedAt }) {
  if (!photoConsentAt) return 'No autorizada';
  if (!photoConsentRevokedAt) return `Autorizada el ${formatDate(photoConsentAt)}`;
  return `Retirada el ${formatDate(photoConsentRevokedAt)} (se había dado el ${formatDate(photoConsentAt)})`;
}

export function MinorPill() {
  return <span className="panel-estado bg-amber-100 text-amber-900">Menor</span>;
}

function Group({ title, rows }) {
  return (
    <section className="public-card rounded-lg p-4 sm:p-6">
      <h2 className="font-serif text-xl font-bold text-petrol-900">{title}</h2>
      <dl className="mt-4 grid gap-x-8 gap-y-4 sm:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-sm text-slate-600">{label}</dt>
            <dd className="font-semibold text-petrol-950 [overflow-wrap:anywhere]">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** Ficha completa de una persona registrada. Montar con `key={id}`. */
export default function MemberDetail({ id, onClose, onDeleted }) {
  const url = `/members/${encodeURIComponent(id)}`;
  const [member, setMember] = useState(null);
  const [error, setError] = useState(null);
  const [toConfirm, setToConfirm] = useState(null);
  const [notice, setNotice] = useState(null);
  const heading = useRef(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const { data } = await api.get(url);
      setMember(data);
    } catch (err) {
      setError(err.response?.status === 404 ? 'missing' : 'failed');
    }
  }, [url]);

  useEffect(() => {
    load();
  }, [load]);

  const missing = error === 'missing';
  const name = member && `${member.firstName} ${member.lastName}`;
  const title = missing ? 'No encontramos a esta persona' : name || 'Ficha';

  useEffect(() => {
    heading.current.focus({ preventScroll: true });
  }, [title]);

  return (
    <>
      <button
        type="button"
        onClick={onClose}
        className="mb-4 inline-flex min-h-11 items-center gap-2 font-semibold text-petrol-600 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Volver a Registrados
      </button>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        {/* Con key, al llegar el nombre es un título nuevo y el lector de pantalla lo anuncia. */}
        <h1 key={title} ref={heading} tabIndex={-1} className="public-title min-w-0 !outline-none [overflow-wrap:anywhere]">
          {title}
        </h1>
        {member?.isMinor && <MinorPill />}
      </div>
      {notice && <Notice>{notice}</Notice>}
      {missing ? (
        <p className="panel-vacio text-slate-700">Puede que su cuenta ya se haya eliminado.</p>
      ) : (
        <ListState items={member} failed={error === 'failed'} load={load}>
          {member && (
            <div className="space-y-4">
              <Group
                title="Datos personales"
                rows={[
                  ['Nombre', member.firstName],
                  ['Apellido', member.lastName],
                  ['DNI', formatDni(member.dni)],
                  ['Fecha de nacimiento', `${formatBirthDate(member.birthDate)} (${member.age} años)`],
                ]}
              />
              <Group
                title="Contacto"
                rows={[
                  ['Celular', member.phone],
                  ['Email', member.email],
                  ['Dirección', member.address],
                ]}
              />
              {member.isMinor && (
                <Group
                  title="Adulto responsable"
                  rows={[
                    ['Nombre y apellido', member.guardianName],
                    ['Celular', member.guardianPhone],
                  ]}
                />
              )}
              <Group
                title="Registro"
                rows={[['Se registró el', formatDate(member.createdAt)]]}
              />
              <Group
                title="Consentimientos"
                rows={[
                  ['Términos y condiciones, aceptados el', dateOrMissing(member.termsAt)],
                  ['Uso de los datos, aceptado el', dateOrMissing(member.consentAt)],
                  ['Quién aceptó', CONSENT_BY[member.consentBy] ?? 'Sin constancia'],
                  ['Versión de los textos', member.textsVersion ?? 'Sin constancia'],
                  ['Publicación de fotos', photoConsent(member)],
                ]}
              />
              {member.photoConsentAt && !member.photoConsentRevokedAt && (
                <button
                  type="button"
                  onClick={() =>
                    setToConfirm({
                      url: `${url}/revoke-photo-consent`,
                      method: 'post',
                      title: '¿Asentar que se retiró la autorización de fotos?',
                      text: `Queda registrado, con la fecha de hoy, que no se pueden publicar fotos de ${name}. No se puede deshacer. Las fotos ya publicadas no se borran solas: hay que quitarlas aparte.`,
                      confirmLabel: 'Sí, dejar asentado',
                      busyLabel: 'Guardando…',
                      failText: 'No se pudo guardar.',
                      onDone: async () => {
                        setNotice('Quedó asentado que se retiró la autorización de fotos.');
                        await load();
                        // El botón que abrió el diálogo ya no está: sin esto, el foco se pierde.
                        heading.current?.focus({ preventScroll: true });
                      },
                    })
                  }
                  className="panel-accion w-full bg-white sm:mr-3 sm:w-auto"
                >
                  <CameraOff className="h-4 w-4" aria-hidden="true" />
                  Retirar autorización de fotos
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  setToConfirm({
                    url,
                    title: `¿Eliminar a ${name}?`,
                    text: `Se eliminan la cuenta de ${name} y todos sus datos. No se puede deshacer.`,
                  })
                }
                className="panel-accion panel-accion-borrar w-full bg-white sm:w-auto"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Eliminar cuenta y datos
              </button>
            </div>
          )}
        </ListState>
      )}
      <DeleteDialog
        target={toConfirm}
        onClose={() => setToConfirm(null)}
        onDeleted={toConfirm?.onDone ?? onDeleted}
      />
    </>
  );
}
