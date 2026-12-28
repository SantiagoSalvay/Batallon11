import { familyErrorMessage, validateAccount, validateNewAccount } from '../../lib/family.js';
import { MIN_BIRTH_DATE, todayInCordoba } from '../../lib/register.js';
import { Field, gridClass } from '../AccessFields.jsx';
import DataConsent from '../DataConsent.jsx';
import { FamilyForm } from './FamilyForm.jsx';
import { BIRTH_HINT, UNREADABLE_DNI } from './format.js';
import { useForm } from './useForm.js';
import { useSend } from './useSend.js';

/** Corrige los datos del adulto, o los carga por primera vez si entró con Google. */
export default function AccountForm({ account, identity, onSaved, onCancel }) {
  const isNew = account.needsData === true;
  const send = useSend();
  const { firstName, lastName, dni, birthDate, address, phone } = account;
  const form = useForm(
    { firstName, lastName, dni: dni ?? '', birthDate, address, phone, ...(isNew && { acceptTerms: false }) },
    {
      validate: (data) => (isNew ? validateNewAccount(data) : validateAccount(data)),
      send: async (body) => onSaved((await send(isNew ? 'post' : 'put', '/family/account', body)).data),
      failText: familyErrorMessage,
    }
  );
  const { bind, bindCheck } = form;

  return (
    <FamilyForm
      form={form}
      title={isNew ? 'Primero, tus datos' : 'Corregir mis datos'}
      intro={
        isNew &&
        'Paso 1 de 3. Son los de la persona adulta responsable, y se cargan una sola vez. Después sigue tu DNI y, al final, los datos de tu hijo o hija.'
      }
      saveLabel={isNew ? 'Guardar y seguir' : 'Guardar mis datos'}
      onCancel={onCancel}
    >
      {identity.status !== 'FALTA' && (
        <p className="rounded-md border-l-4 border-petrol-600 bg-papel px-4 py-3 font-semibold text-petrol-950">
          Si cambiás tu nombre, tu apellido, tu DNI o tu fecha de nacimiento, aunque sea una tilde, vas a tener que
          mostrar tu DNI de nuevo. El celular y la dirección los podés cambiar sin problema.
        </p>
      )}
      <div className={gridClass}>
        <Field {...bind('firstName')} label="Nombre" autoComplete="given-name" />
        <Field {...bind('lastName')} label="Apellido" autoComplete="family-name" />
        <Field {...bind('dni')} label="DNI" hint={dni === null && UNREADABLE_DNI} inputMode="numeric" autoComplete="off" />
        <Field
          {...bind('birthDate')}
          label="Fecha de nacimiento"
          hint={BIRTH_HINT}
          type="date"
          min={MIN_BIRTH_DATE}
          max={todayInCordoba()}
          autoComplete="bday"
        />
        <Field
          {...bind('address')}
          label="Dirección"
          hint="Calle, número y localidad."
          autoComplete="street-address"
          wide
        />
        <Field {...bind('phone')} label="Celular" hint="Con la característica." type="tel" autoComplete="tel" />
      </div>
      <p className="text-sm text-slate-700 [overflow-wrap:anywhere]">
        Tu email es <strong>{account.email}</strong>. No se puede cambiar desde acá.
      </p>
      {isNew && <DataConsent field={bindCheck('acceptTerms')} />}
    </FamilyForm>
  );
}
