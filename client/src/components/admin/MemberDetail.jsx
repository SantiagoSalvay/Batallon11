import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ArrowLeft, CameraOff, Trash2 } from 'lucide-react';
import { api } from '../../services/api.js';
import { DeleteDialog, ListState, Notice } from './AdminUi.jsx';
import { localStageBySlug } from '../../lib/stages.js';
import { formatBirthDate, formatDate, formatDni, photoConsent } from './memberFormat.js';
import { statusText } from './verification.js';

const CONSENT_BY = { TITULAR: 'La propia persona', ADULTO: 'El adulto responsable' };
const dateOrMissing = (d) => (d ? formatDate(d) : 'Sin constancia');

export function MinorPill() {
  return <span className="panel-estado bg-amber-100 text-amber-900">Menor</span>;
}

export function ReviewPill() {
  return <span className="panel-estado bg-red-100 text-red-900">Para revisar</span>;
}

export function Group({ title, rows }) {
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

function FamilyChildren({ items }) {
  return (
    <section className="public-card rounded-lg p-4 sm:p-6">
      <h2 className="font-serif text-xl font-bold text-petrol-900">Personas que anotó</h2>
      {items.length === 0 && <p className="mt-2 text-slate-700">Todavía no anotó a nadie.</p>}
      <ul className="mt-2 divide-y divide-slate-200">
        {items.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-slate-700">
            <Link
              to={`/admin/chicos?ficha=${c.id}`}
              className="inline-flex min-h-12 items-center font-bold text-petrol-600 underline underline-offset-4 [overflow-wrap:anywhere]"
            >
              {c.firstName} {c.lastName}
            </Link>
            <span>
              {c.age} años, {localStageBySlug(c.stageSlug)?.name ?? 'sin etapa'}
              {c.isSelf && ' (titular de la cuenta)'}
            </span>
            {c.deactivatedAt && <span className="panel-estado panel-estado-no">De baja</span>}
          </li>
        ))}
      </ul>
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
        {member?.needsReview && <ReviewPill />}
      </div>
      {notice && <Notice>{notice}</Notice>}
      {missing ? (
        <p className="panel-vacio text-slate-700">Puede que su cuenta ya se haya eliminado.</p>
      ) : (
        <ListState items={member} failed={error === 'failed'} load={load}>
          {member && (
            <div className="space-y-4">
              {member.needsReview && (
                <p className="panel-vacio !p-4 text-slate-700">
                  Es una cuenta de antes, a nombre de un menor de 18. Pedile a la familia que un adulto cree la suya y lo
                  anote desde ahí.
                </p>
              )}
              <Group title="Verificación de identidad" rows={[['Estado', statusText(member.identity)]]} />
              {!member.isMinor && member.identity?.status !== 'VERIFICADA' && (
                <Link to={`/admin/verificar?ficha=${id}`} className="panel-accion !min-h-12 w-full bg-white sm:w-auto">
                  {member.identity?.status === 'EN_REVISION' && member.identity.method === 'FOTO'
                    ? 'Revisar la foto del DNI'
                    : 'Verificar en persona'}
                </Link>
              )}
              <FamilyChildren items={member.children ?? []} />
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
                rows={[
                  ['Se registró el', formatDate(member.createdAt)],
                  ['Entra con Google', member.googleLinked ? 'Sí' : 'No'],
                ]}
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
                    text: `Se eliminan la cuenta de ${name} y todos sus datos${
                      member.children?.length ? ', con las personas que anotó, sus fichas de salud y su asistencia' : ''
                    }. No se puede deshacer.`,
                    list: member.children?.map((c) => `${c.firstName} ${c.lastName}`),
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
