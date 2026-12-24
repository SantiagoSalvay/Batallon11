import { api } from '../../services/api.js';
import { familyErrorMessage, validateAccount } from '../../lib/family.js';
import { MIN_BIRTH_DATE, todayInCordoba } from '../../lib/register.js';
import { Field, gridClass } from '../AccessFields.jsx';
import { FamilyForm } from './FamilyForm.jsx';
import { useForm } from './useForm.js';

export default function AccountForm({ account, onSaved, onCancel }) {
  const { firstName, lastName, dni, birthDate, address, phone } = account;
  const form = useForm(
    { firstName, lastName, dni: dni ?? '', birthDate, address, phone },
    {
      validate: (data) => validateAccount(data),
      send: async (body) => onSaved((await api.put('/family/account', body)).data),
      failText: familyErrorMessage,
    }
  );
  const { bind } = form;

  return (
    <FamilyForm form={form} title="Tus datos" saveLabel="Guardar mis datos" onCancel={onCancel}>
      <div className={gridClass}>
        <Field {...bind('firstName')} label="Nombre" autoComplete="given-name" />
        <Field {...bind('lastName')} label="Apellido" autoComplete="family-name" />
        <Field {...bind('dni')} label="DNI" inputMode="numeric" autoComplete="off" />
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
