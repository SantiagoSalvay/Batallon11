import { familyErrorMessage, validateAccount } from '../../lib/family.js';
import { MIN_BIRTH_DATE, todayInCordoba } from '../../lib/register.js';
import { Field, gridClass } from '../AccessFields.jsx';
import { FamilyForm } from './FamilyForm.jsx';
import { UNREADABLE_DNI } from './format.js';
import { useForm } from './useForm.js';
import { useSend } from './useSend.js';

export default function AccountForm({ account, identity, onSaved, onCancel }) {
  const send = useSend();
  const { firstName, lastName, dni, birthDate, address, phone } = account;
  const form = useForm(
    { firstName, lastName, dni: dni ?? '', birthDate, address, phone },
    {
      validate: (data) => validateAccount(data),
      send: async (body) => onSaved((await send('put', '/family/account', body)).data),
      failText: familyErrorMessage,
    }
  );
  const { bind } = form;

  return (
    <FamilyForm form={form} title="Tus datos" saveLabel="Guardar mis datos" onCancel={onCancel}>
      {identity.status !== 'FALTA' && (
        <p className="rounded-md border-l-4 border-petrol-600 bg-papel px-4 py-3 font-semibold text-petrol-950">
          Si cambiás tu nombre, tu apellido, tu DNI o tu fecha de nacimiento, aunque sea una tilde, vas a tener que
          verificar tu identidad de nuevo. El celular y la dirección los podés cambiar sin problema.
        </p>
      )}
      <div className={gridClass}>
        <Field {...bind('firstName')} label="Nombre" autoComplete="given-name" />
        <Field {...bind('lastName')} label="Apellido" autoComplete="family-name" />
        <Field {...bind('dni')} label="DNI" hint={dni === null && UNREADABLE_DNI} inputMode="numeric" autoComplete="off" />
        <Field
          {...bind('birthDate')}
          label="Fecha de nacimiento"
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
    </FamilyForm>
  );
}
