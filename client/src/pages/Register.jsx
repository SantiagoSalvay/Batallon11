import { Link, useNavigate } from 'react-router';
import { api } from '../services/api.js';
import { MIN_BIRTH_DATE, registerErrorMessage, todayInCordoba, validateRegister } from '../lib/register.js';
import {
  Field,
  FormError,
  gridClass,
  legendClass,
  linkClass,
  PasswordInput,
} from '../components/AccessFields.jsx';
import { useForm } from '../components/family/useForm.js';
import DataConsent from '../components/DataConsent.jsx';
import BackLink from '../components/BackLink.jsx';
import GoogleButton from '../components/GoogleButton.jsx';
import Seo from '../components/Seo.jsx';
import LEGAL from '../../../shared/legal.json';

const EMPTY = {
  firstName: '',
  lastName: '',
  dni: '',
  birthDate: '',
  address: '',
  phone: '',
  email: '',
  password: '',
  passwordConfirm: '',
  acceptTerms: false,
};

function ComingSoon() {
  return (
    <div className="w-full max-w-md">
      <Seo title="Registrarse" noindex />
      <h1 tabIndex={-1} className="font-serif text-3xl font-bold text-petrol-900 !outline-none">
        Registrarse
      </h1>
      <p className="mt-6 border-t-4 border-sol pt-6 font-serif text-2xl font-bold text-petrol-900">Próximamente</p>
      <p className="mt-2 leading-7 text-slate-700">
        Estamos preparando el registro. Cuando esté listo, vas a poder crear tu cuenta desde esta página.
      </p>
      <p className="mt-8 text-slate-700">
        ¿Ya tenés cuenta?{' '}
        <Link to="/iniciar-sesion" className={linkClass}>
          Iniciá sesión
        </Link>
      </p>
      <div className="mt-6">
        <BackLink to="/">Volver al sitio</BackLink>
      </div>
    </div>
  );
}

export default function Register() {
  return LEGAL.registroAbierto ? <RegisterForm /> : <ComingSoon />;
}

function RegisterForm() {
  const navigate = useNavigate();
  const { formProps, bind, bindCheck, formError, sending } = useForm(EMPTY, {
    validate: validateRegister,
    send: async (body) => {
      await api.post('/auth/register', body);
      navigate('/iniciar-sesion', { replace: true, state: { registered: true, email: body.email.trim() } });
    },
    failText: registerErrorMessage,
  });

  return (
    <>
      <Seo title="Registrarse" noindex />
      <form id="registro" {...formProps} className="w-full max-w-xl">
        <h1 tabIndex={-1} className="font-serif text-3xl font-bold text-petrol-900 !outline-none">
          Registrate
        </h1>
        <div className="mb-7 mt-2 space-y-2 text-slate-700">
          <p>
            La cuenta es de una persona de 18 años o más: mamá, papá, tutor o tutora, o quien se anota a sí mismo.
          </p>
          <p>
            <strong>Primero creás tu cuenta y después agregás a tus hijos e hijas.</strong> Todos los datos son
            obligatorios.
          </p>
        </div>

        <GoogleButton intent="login" separator />

        <fieldset>
          <legend className={legendClass}>Tus datos</legend>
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
          </div>
        </fieldset>

        <fieldset className="mt-8">
          <legend className={legendClass}>Contacto</legend>
          <div className={gridClass}>
            <Field
              {...bind('phone')}
              label="Celular"
              hint="Con la característica, por ejemplo 351 555 0000."
              type="tel"
              autoComplete="tel"
            />
            <Field
              {...bind('email')}
              label="Email"
              hint="Lo vas a usar para iniciar sesión."
              type="email"
              autoComplete="email"
              autoCapitalize="none"
            />
          </div>
        </fieldset>

        <fieldset className="mt-8">
          <legend className={legendClass}>Tu cuenta</legend>
          <div className={gridClass}>
            <Field
              {...bind('password')}
              as={PasswordInput}
              label="Contraseña"
              hint="Mínimo 12 caracteres."
              autoComplete="new-password"
            />
            <Field
              {...bind('passwordConfirm')}
              as={PasswordInput}
              label="Repetí la contraseña"
              autoComplete="new-password"
            />
          </div>
        </fieldset>

        <DataConsent field={bindCheck('acceptTerms')} />

        <FormError>{formError}</FormError>

        <button
          className="public-button-primary mt-7 min-h-12 w-full disabled:cursor-wait disabled:opacity-70"
          disabled={sending}
        >
          {sending ? 'Enviando…' : 'Registrarme'}
        </button>

        <p className="mt-6 text-center text-slate-700">
          ¿Ya tenés cuenta?{' '}
          <Link to="/iniciar-sesion" className={linkClass}>
            Iniciá sesión
          </Link>
        </p>
        <div className="mt-6 text-center">
          <BackLink to="/">Volver al sitio</BackLink>
        </div>
      </form>
    </>
  );
}
