import { Camera, IdCard } from 'lucide-react';
import { IDENTITY_REASONS, identityStatus } from '../../lib/family.js';
import { formatDay } from './format.js';

const PILLS = {
  FALTA: 'bg-amber-100 text-amber-900',
  OTRA_FOTO: 'bg-amber-100 text-amber-900',
  EN_REVISION: 'bg-slate-200 text-slate-800',
  VERIFICADA: 'panel-estado-si',
};

/** Estado de la verificación del adulto. `onInPerson` pide confirmación afuera. */
export default function IdentityCard({ identity, onPhoto, onInPerson }) {
  const { status, method, reason, submittedAt, expiresAt } = identity;
  const verified = status === 'VERIFICADA';
  const waiting = status === 'EN_REVISION';
  const inPerson = waiting && method === 'EN_PERSONA';

  return (
    <section aria-labelledby="identidad" className="public-card mb-8 rounded-lg p-4 sm:p-6">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2 id="identidad" className="font-serif text-2xl font-bold text-petrol-900">
          Tu identidad
        </h2>
        <span className={`panel-estado !text-sm ${PILLS[status]}`}>{identityStatus(identity)}</span>
      </div>

      <div className="mt-3 max-w-2xl space-y-2 leading-7 text-slate-700">
        {!waiting && reason && <p className="font-semibold text-petrol-950">{IDENTITY_REASONS[reason]}</p>}
        {status === 'FALTA' && (
          <p>
            Es el primer paso: comprobamos que quien anota a los chicos es una persona adulta. Después vas a poder
            agregar a tus hijos e hijas.
          </p>
        )}
        {inPerson && <p>Mostrale tu DNI a la administración del batallón cuando te acerques. No hace falta que subas nada.</p>}
        {waiting && !inPerson && (
          <p>
            Recibimos la foto de tu DNI el {formatDay(submittedAt)}. La administración la va a revisar.
            {expiresAt && ` Si no llega a hacerlo antes del ${formatDay(expiresAt)}, la descartamos y te pedimos otra.`}
          </p>
        )}
        {waiting && (
          <p>
            <strong>Mientras tanto ya podés agregar a tus hijos e hijas.</strong> Los coordinadores los van a ver cuando
            tu identidad esté verificada.
          </p>
        )}
        {verified && <p>Ya está todo listo. Si cambiás tu nombre, tu DNI o tu fecha de nacimiento, te lo pedimos otra vez.</p>}
      </div>

      {!verified && (
        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <button
            type="button"
            onClick={onPhoto}
            className={`min-h-12 gap-2 ${waiting ? 'public-button-outline !w-full sm:!w-fit' : 'public-button-primary'}`}
          >
            <Camera className="h-5 w-5" aria-hidden="true" />
            {waiting && !inPerson ? 'Cambiar la foto' : 'Subir la foto de mi DNI'}
          </button>
          {!inPerson && (
            <button type="button" onClick={onInPerson} className="public-button-outline min-h-12 !w-full sm:!w-fit">
              <IdCard className="h-5 w-5" aria-hidden="true" />
              Prefiero mostrarlo en persona
            </button>
          )}
        </div>
      )}
    </section>
  );
}
