import { Consent, legendClass, NewTabLink } from './AccessFields.jsx';
import LEGAL from '../../../shared/legal.json';

/** Para qué se piden los datos y la casilla obligatoria. `field` es bindCheck('acceptTerms'). */
export default function DataConsent({ field }) {
  return (
    <fieldset className="mt-8">
      <legend className={legendClass}>Permisos</legend>
      <div className="space-y-2 rounded-md bg-papel p-4 text-sm leading-6 text-slate-700 [overflow-wrap:anywhere]">
        <p>
          <strong>Para qué pedimos los datos:</strong> {LEGAL.finalidad}
        </p>
        <p>
          <strong>Responsable de los datos:</strong> {LEGAL.responsable}
        </p>
        <p>
          <NewTabLink to="/privacidad">Leé la política de privacidad</NewTabLink>
        </p>
      </div>
      <Consent {...field} required label="Acepto los términos y condiciones y la política de privacidad.">
        <NewTabLink to="/terminos">Leé los términos y condiciones</NewTabLink>
      </Consent>
    </fieldset>
  );
}
