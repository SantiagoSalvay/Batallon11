import {
  emergencyFromForm,
  emergencyToForm,
  familyErrorMessage,
  RELATIONSHIPS,
  stageName,
  stagePreview,
  validateChild,
  validateSelf,
  yearsText,
} from '../../lib/family.js';
import { MIN_BIRTH_DATE, todayInCordoba } from '../../lib/register.js';
import { Consent, Field, gridClass, legendClass, NewTabLink } from '../AccessFields.jsx';
import { EmergencyFields, FamilyForm } from './FamilyForm.jsx';
import { BIRTH_HINT, UNREADABLE_DNI } from './format.js';
import { useForm } from './useForm.js';
import { useSend } from './useSend.js';

/** Edad y etapa apenas se carga la fecha. Con `person`, la etapa ya está puesta y no cambia sola. */
function StagePreview({ birthDate, person }) {
  const preview = stagePreview(birthDate);
  let text = null;
  if (preview && person) {
    text = `Tiene ${yearsText(preview.age)}. Está en ${stageName(person.stageSlug)}: la etapa solo la cambia el batallón.`;
  } else if (preview?.stage) {
    text = `Tiene ${yearsText(preview.age)}. Le corresponde la etapa ${preview.stage.name}.`;
  } else if (preview) {
    text = `Tiene ${yearsText(preview.age)}. Las etapas empiezan a los 8: queda “Sin etapa” y el batallón se va a contactar con vos.`;
  }
  return (
    <div role="status">
      {text && (
        <p className="rounded-md border-l-4 border-petrol-600 bg-papel px-4 py-3 font-semibold text-petrol-950">{text}</p>
      )}
    </div>
  );
}

const emptyChild = { firstName: '', lastName: '', dni: '', birthDate: '', relationship: '' };

/**
 * Agrega o corrige a una persona. `isSelf`: es el titular y sus datos salen de la cuenta.
 * `first`: es el último de los tres pasos para anotar al primer hijo o hija.
 */
export default function PersonForm({ person, isSelf, first, account, onSaved, onCancel }) {
  const sendIt = useSend();
  const form = useForm(
    {
      ...(!isSelf &&
        Object.fromEntries(Object.keys(emptyChild).map((key) => [key, person?.[key] ?? emptyChild[key]]))),
      ...emergencyToForm(person?.emergency),
      photoConsent: false,
    },
    {
      validate: (data) => (isSelf ? validateSelf(data) : validateChild(data)),
      send: async (data) => {
        const { firstName, lastName, dni, birthDate, relationship, photoConsent } = data;
        const body = {
          ...(!isSelf && { firstName, lastName, dni, birthDate, relationship }),
          emergency: emergencyFromForm(data),
        };
        const request = person
          ? sendIt('put', `/family/members/${person.id}`, body)
          : sendIt('post', '/family/members', { ...body, ...(isSelf && { isSelf }), photoConsent });
        const saved = await request.catch((err) => {
          const { code, message } = err.response?.data ?? {};
          if (code === 'ALREADY_ADDED' && !isSelf) err.fields = [{ field: 'dni', message }];
          throw err;
        });
        onSaved(saved.data);
      },
      failText: familyErrorMessage,
    }
  );
  const { data, bind, bindCheck } = form;

  let title = 'Agregar hijo o hija';
  if (person) title = `Corregir los datos de ${person.firstName}`;
  else if (isSelf) title = 'Anotarme a mí';

  return (
    <FamilyForm
      form={form}
      title={title}
      intro={!person && `${first ? 'Paso 3 de 3. ' : ''}Cuando guardes, te pedimos la ficha de salud y listo.`}
      saveLabel={person ? 'Guardar cambios' : 'Guardar y seguir'}
      onCancel={onCancel}
    >
      {isSelf ? (
        <div className="space-y-4">
          <p className="text-slate-700">
            Usamos los datos de tu cuenta: <strong>{account.firstName} {account.lastName}</strong>. Si hay algo mal,
            corregilo en “Mis datos”.
          </p>
          <StagePreview birthDate={account.birthDate} person={person} />
        </div>
      ) : (
        <fieldset>
          <legend className={legendClass}>Datos del chico o la chica</legend>
          <div className={gridClass}>
            <Field {...bind('firstName')} label="Nombre" autoComplete="off" />
            <Field {...bind('lastName')} label="Apellido" autoComplete="off" />
            <Field {...bind('dni')} label="DNI" hint={person?.dni === null && UNREADABLE_DNI} inputMode="numeric" autoComplete="off" />
            <Field
              {...bind('birthDate')}
              label="Fecha de nacimiento"
              hint={BIRTH_HINT}
              type="date"
              min={MIN_BIRTH_DATE}
              max={todayInCordoba()}
              autoComplete="off"
            />
            <div className="sm:col-span-2">
              <StagePreview birthDate={data.birthDate} person={person} />
            </div>
            <Field {...bind('relationship')} as="select" label="¿Qué sos vos del chico o la chica?" wide>
              <option value="">Elegí una opción</option>
              {Object.entries(RELATIONSHIPS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Field>
          </div>
        </fieldset>
      )}

      <EmergencyFields bind={bind} />

      {!person && (
        <fieldset>
          <legend className={legendClass}>Fotos (opcional)</legend>
          <Consent
            {...bindCheck('photoConsent')}
            label={
              isSelf
                ? 'Autorizo a publicar fotos en las que aparezca.'
                : 'Autorizo a publicar fotos en las que aparezca este chico o esta chica.'
            }
          >
            Si no la marcás, seguís igual. Podés retirar el permiso cuando quieras desde “Mi familia”.{' '}
            <NewTabLink to="/imagenes">Leé cómo usamos las imágenes</NewTabLink>
          </Consent>
        </fieldset>
      )}
    </FamilyForm>
  );
}
