import { useState } from 'react';
import { HeartPulse, Pencil, TriangleAlert, UserMinus } from 'lucide-react';
import { familyErrorMessage, RELATIONSHIPS, stageName, yearsText } from '../../lib/family.js';
import { STAGE_LOGOS } from '../../lib/stageAssets.js';
import { FieldError } from '../AccessFields.jsx';
import { formatBirthDate, formatDay, formatDni } from './format.js';
import { useSend } from './useSend.js';
import LEGAL from '../../../../shared/legal.json';

export const hasPhotoConsent = (person) => Boolean(person.photoConsentAt && !person.photoConsentRevokedAt);

function photoText({ photoConsentAt, photoConsentRevokedAt }) {
  if (!photoConsentAt) return 'No autorizaste a publicar fotos.';
  if (photoConsentRevokedAt) return `Retiraste la autorización el ${formatDay(photoConsentRevokedAt)}.`;
  return `Autorizaste a publicar fotos el ${formatDay(photoConsentAt)}.`;
}

export function PhotoConsent({ person, onChanged }) {
  const send = useSend();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const granted = hasPhotoConsent(person);

  const toggle = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const { data } = await send('put', `/family/members/${person.id}/photo-consent`, { granted: !granted });
      onChanged(data);
    } catch (err) {
      setError(familyErrorMessage(err));
    }
    setBusy(false);
  };

  return (
    <>
      <p role="status">{photoText(person)}</p>
      {(granted || LEGAL.registroAbierto) && (
        <button
          type="button"
          onClick={toggle}
          aria-disabled={busy}
          className="min-h-12 text-left font-bold text-petrol-900 underline underline-offset-4"
        >
          {granted ? 'Retirar la autorización' : 'Autorizar fotos'}
          <span className="sr-only"> de {person.firstName}</span>
        </button>
      )}
      <div role="alert">
        <FieldError id={`fotos-${person.id}`}>{error}</FieldError>
      </div>
    </>
  );
}

function Row({ label, children }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-slate-600">{label}</dt>
      <dd className="font-semibold text-petrol-950 [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

export default function PersonCard({ person, onEdit, onHealth, onDeleteHealth, onDeactivate, onChanged }) {
  const name = `${person.firstName} ${person.lastName}`;
  const { emergency } = person;
  // Tiene fecha pero no contenido: se guardó y el servidor no la pudo descifrar.
  const unreadable = !person.health && person.healthUpdatedAt;

  return (
    <li id={`persona-${person.id}`} tabIndex={-1} className="public-card scroll-mt-20 rounded-lg p-[min(1rem,5vw)] !outline-none sm:p-6">
      <div className="flex flex-wrap items-center gap-4">
        {person.stageSlug && (
          <img
            src={STAGE_LOGOS[person.stageSlug]}
            alt=""
            width="64"
            height="64"
            className="h-14 w-14 shrink-0 object-contain sm:h-16 sm:w-16"
          />
        )}
        <div className="max-w-full flex-1">
          <h3 className="font-serif text-xl font-bold text-petrol-900">{name}</h3>
          <p className="text-slate-700">
            {person.isSelf && 'Vos, '}
            {yearsText(person.age)}. <strong>{stageName(person.stageSlug)}</strong>
          </p>
        </div>
      </div>

      {!person.stageSlug && (
        <p className="mt-4 rounded-md border-l-4 border-petrol-600 bg-papel px-4 py-3 font-semibold text-petrol-950">
          Todavía no tiene etapa. El batallón se va a contactar con vos.
        </p>
      )}

      {person.approved === false && (
        <p className="mt-4 text-sm text-slate-700">
          Los coordinadores todavía no lo ven: falta que el batallón revise tu DNI.
        </p>
      )}

      {/* Con el registro cerrado no se cargan fichas, pero las que hay se pueden borrar. */}
      {person.health || !LEGAL.registroAbierto ? (
        person.healthUpdatedAt && (
          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-1">
            <p className="w-full text-slate-700">
              <strong>Ficha de salud</strong> actualizada el {formatDay(person.healthUpdatedAt)}.
            </p>
            {LEGAL.registroAbierto && (
              <button
                type="button"
                onClick={onHealth}
                className="min-h-12 text-left font-bold text-petrol-900 underline underline-offset-4"
              >
                Ver o corregir la ficha<span className="sr-only"> de {name}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onDeleteHealth}
              className="min-h-12 text-left font-bold text-petrol-900 underline underline-offset-4"
            >
              Retirar el permiso y borrarla<span className="sr-only">: ficha de salud de {name}</span>
            </button>
          </div>
        )
      ) : (
        <div className="mt-5 rounded-md bg-amber-100 p-[min(1rem,5vw)] text-amber-900">
          <p className="flex gap-2 font-bold">
            <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            {unreadable ? 'No pudimos leer la ficha de salud' : 'Falta la ficha de salud'}
          </p>
          <p className="mt-1 text-sm">
            {unreadable
              ? `La habías guardado el ${formatDay(person.healthUpdatedAt)}, pero hubo un problema. Por favor, cargala de nuevo.`
              : 'Sin ella, los coordinadores no saben si tienen que tener algún cuidado.'}
          </p>
          <button type="button" onClick={onHealth} className="public-button-sol mt-3 min-h-12 w-full gap-2 sm:w-auto">
            <HeartPulse className="h-5 w-5" aria-hidden="true" />
            {unreadable ? 'Cargar la ficha de nuevo' : 'Completar la ficha'}
            <span className="sr-only"> de {name}</span>
          </button>
        </div>
      )}

      <dl className="mt-5 grid gap-x-8 gap-y-4 border-t border-slate-200 pt-5 sm:grid-cols-2">
        <Row label="DNI">{formatDni(person.dni)}</Row>
        <Row label="Fecha de nacimiento">{formatBirthDate(person.birthDate)}</Row>
        {person.relationship && <Row label="Tu vínculo">{RELATIONSHIPS[person.relationship]}</Row>}
        <Row label="Contacto de emergencia">
          {emergency ? `${emergency.name} (${emergency.relationship}), ${emergency.phone}` : 'Sin cargar'}
        </Row>
        <Row label="Fotos">
          <PhotoConsent person={person} onChanged={onChanged} />
        </Row>
      </dl>

      <div className="mt-5 flex flex-wrap gap-3 letra:flex-col">
        <button type="button" onClick={onEdit} className="panel-accion">
          <Pencil className="h-4 w-4" aria-hidden="true" />
          {person.isSelf ? 'Contacto de emergencia' : 'Corregir datos'}
          <span className="sr-only"> de {name}</span>
        </button>
        <button type="button" onClick={onDeactivate} className="panel-accion panel-accion-borrar">
          <UserMinus className="h-4 w-4" aria-hidden="true" />
          Dar de baja<span className="sr-only"> a {name}</span>
        </button>
      </div>
    </li>
  );
}
