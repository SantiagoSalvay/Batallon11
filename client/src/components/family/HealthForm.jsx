import { api } from '../../services/api.js';
import {
  ANSWERS,
  familyErrorMessage,
  healthFromForm,
  healthToForm,
  QUESTIONS,
  validateHealth,
} from '../../lib/family.js';
import { Consent, Field, FieldError, gridClass, legendClass, NewTabLink } from '../AccessFields.jsx';
import { FamilyForm } from './FamilyForm.jsx';
import { formatDay } from './format.js';
import { useForm } from './useForm.js';
import LEGAL from '../../../../shared/legal.json';

function Question({ question, form }) {
  const { data, errors, change, bind } = form;
  const id = `health.${question.key}.answer`;
  const error = errors[id];
  const answer = data[id];

  return (
    <fieldset
      id={id}
      role="radiogroup"
      aria-required="true"
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? `${id}-error` : undefined}
    >
      <legend className={legendClass}>{question.title}</legend>
      <div className="grid gap-3 sm:grid-cols-3">
        {Object.entries(ANSWERS).map(([value, label]) => (
          <label key={value} className="panel-opcion items-center !p-3 font-semibold text-petrol-950">
            <input type="radio" name={id} value={value} checked={answer === value} onChange={change} className="!mt-0" />
            {label}
          </label>
        ))}
      </div>
      <FieldError id={id}>{error}</FieldError>
      {answer === 'YES' && (
        <div className="mt-4">
          <Field
            {...bind(`health.${question.key}.detail`)}
            as="textarea"
            rows={3}
            maxLength={1000}
            label={`${question.title}: contanos el detalle`}
            hint={question.detail}
            autoComplete="off"
          />
        </div>
      )}
      {answer === 'TALK' && (
        <p className="mt-3 text-sm text-slate-700">
          Queda marcado para que lo hablen. Acercate a los coordinadores antes de la primera actividad.
        </p>
      )}
    </fieldset>
  );
}

export default function HealthForm({ person, onSaved, onCancel }) {
  const form = useForm(healthToForm(person.health), {
    validate: validateHealth,
    send: async (data) =>
      onSaved(
        (await api.put(`/family/members/${person.id}/health`, { health: healthFromForm(data), consent: data.consent }))
          .data
      ),
    failText: familyErrorMessage,
  });
  const { bind, bindCheck } = form;

  return (
    <FamilyForm
      form={form}
      title={`Ficha de salud de ${person.firstName}`}
      intro={
        person.health
          ? `Última actualización: ${formatDay(person.healthUpdatedAt)}.`
          : 'Sirve para cuidar a cada persona en las actividades. Elegí una respuesta en cada una de las cuatro preguntas.'
      }
      saveLabel="Guardar ficha de salud"
      onCancel={onCancel}
    >
      {QUESTIONS.map((question) => (
        <Question key={question.key} question={question} form={form} />
      ))}

      <fieldset>
        <legend className={legendClass}>Otros datos (opcional)</legend>
        <div className={gridClass}>
          <Field {...bind('health.insurance')} required={false} maxLength={100} label="Obra social" autoComplete="off" />
          <Field
            {...bind('health.insuranceNumber')}
            required={false}
            maxLength={100}
            label="Número de afiliado"
            autoComplete="off"
          />
          <Field
            {...bind('health.emergencyInstructions')}
            as="textarea"
            rows={3}
            required={false}
            maxLength={1000}
            label="Qué hacer en una emergencia"
            wide
          />
          <Field
            {...bind('health.notes')}
            as="textarea"
            rows={3}
            required={false}
            maxLength={1000}
            label="Otras observaciones"
            wide
          />
        </div>
      </fieldset>

      <fieldset>
        <legend className={legendClass}>Tu permiso para guardar la ficha</legend>
        <div className="space-y-2 rounded-md bg-papel p-4 text-sm leading-6 text-slate-700">
          <p>
            <strong>Para qué se usa:</strong> para cuidar a {person.firstName} en las actividades y saber qué hacer si
            le pasa algo.
          </p>
          <p>
            <strong>Quién la ve:</strong> los coordinadores de su etapa y la administración.
          </p>
          <p>Podés retirar este permiso cuando quieras desde “Mi familia”: la ficha se borra.</p>
          {LEGAL.registroAbierto && (
            <p>
              <NewTabLink to="/privacidad">Leé la política de privacidad</NewTabLink>
            </p>
          )}
        </div>
        <Consent
          {...bindCheck('consent')}
          required
          label={`Acepto que el batallón guarde y use estos datos de salud de ${person.firstName}.`}
        >
          Sin este permiso no guardamos la ficha.
        </Consent>
      </fieldset>
    </FamilyForm>
  );
}
