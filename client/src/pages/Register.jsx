import { Link, useNavigate } from 'react-router';
import { useAccessCallback } from '../lib/useAccessCallback.js';
import { api } from '../services/api.js';
import { MIN_BIRTH_DATE, registerErrorMessage, todayInCordoba, validateRegister } from '../lib/register.js';
import {
  Field,
  FormError,
  gridClass,
  legendClass,
  PasswordInput,
  tapLinkClass,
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

function LoginLink() {
  const { link } = useAccessCallback();
  return (
    <>
      ¿Ya tenés cuenta?{' '}
      <Link {...link('/iniciar-sesion')} className={tapLinkClass}>
        Entrá acá
      </Link>
    </>
  );
}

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
        <LoginLink />
      </p>
      <div className="mt-2 [&>a]:min-h-12">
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
  const { callback, from, send } = useAccessCallback();
  const { formProps, bind, bindCheck, formError, sending } = useForm(EMPTY, {
    validate: validateRegister,
    send: async (body) => {
      await send((current) => api.post('/auth/register', { ...body, callback: current }));
      navigate('/iniciar-sesion', {
        replace: true,
        state: { registered: true, email: body.email.trim(), from },
      });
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
            <strong>Primero creás tu cuenta y después agregás a tus hijos e hijas.</strong>
          </p>
          <p>
            Son cuatro partes cortas: tus datos, contacto, tu contraseña y permisos. Hay que completar todo.
          </p>
        </div>

        <GoogleButton intent="login" callback={callback} separator />

        <fieldset>
          <legend className={legendClass}>1. Tus datos</legend>
          <div className={gridClass}>
            <Field {...bind('firstName')} label="Nombre" autoComplete="given-name" />
            <Field {...bind('lastName')} label="Apellido" autoComplete="family-name" />
            <Field {...bind('dni')} label="DNI" hint="Solo los números." inputMode="numeric" autoComplete="off" />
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
          <legend className={legendClass}>2. Contacto</legend>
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
              hint="Lo vas a usar para entrar a tu cuenta."
              type="email"
              autoComplete="email"
              autoCapitalize="none"
            />
          </div>
        </fieldset>

        <fieldset className="mt-8">
          <legend className={legendClass}>3. Tu contraseña</legend>
          <div className={gridClass}>
            <Field
              {...bind('password')}
              as={PasswordInput}
              label="Contraseña"
              hint="Como mínimo 12 letras o números. Anotala en un lugar seguro."
              autoComplete="new-password"
            />
            <Field
              {...bind('passwordConfirm')}
              as={PasswordInput}
              label="Escribila otra vez"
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
          <LoginLink />
        </p>
        <div className="mt-2 text-center [&>a]:min-h-12">
          <BackLink to="/">Volver al sitio</BackLink>
        </div>
      </form>
    </>
  );
}
