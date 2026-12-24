import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { MIN_BIRTH_DATE, registerErrorMessage, todayInCordoba, validateRegister } from '../lib/register.js';
import {
  Consent,
  Field,
  FormError,
  gridClass,
  legendClass,
  linkClass,
  NewTabLink,
  PasswordInput,
} from '../components/AccessFields.jsx';
import { useForm } from '../components/family/useForm.js';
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
  consent: false,
};

const GOOGLE_EXPIRED =
  'Los datos de Google ya vencieron o no llegaron. Empezá de nuevo con Google o registrate con tu email.';

const noticeClass =
  'mb-6 rounded-md border-l-4 border-petrol-600 bg-papel px-4 py-3 text-sm font-semibold text-petrol-950';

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
  const { refresh } = useAuth();
  const [params] = useSearchParams();
  // Se mira una sola vez: durante el cruce con el ingreso la dirección cambia y este formulario sigue a la vista.
  const [google, setGoogle] = useState(() => (params.get('google') === '1' ? { state: 'loading' } : null));
  const withGoogle = google?.state === 'ready';

  const { formProps, setData, bind, bindCheck, formError, sending } = useForm(EMPTY, {
    validate: (data) => validateRegister(data, { google: withGoogle }),
    send: async ({ email, password, passwordConfirm, ...body }) => {
      if (withGoogle) {
        await api.post('/auth/register/google', body);
        await refresh();
        navigate('/mi-familia', { replace: true });
        return;
      }
      await api.post('/auth/register', { ...body, email, password, passwordConfirm });
      navigate('/iniciar-sesion', { replace: true, state: { registered: true, email: email.trim() } });
    },
    failText: (err) => {
      if (withGoogle && err.response?.status === 410) {
        setGoogle({ state: 'expired' });
        return `${GOOGLE_EXPIRED} Lo que escribiste sigue acá.`;
      }
      if (withGoogle && err.response?.status === 409) {
        return (
          <>
            {err.response.data?.message ?? 'Ya hay una cuenta con esos datos.'}{' '}
            <Link to="/iniciar-sesion" className={linkClass}>
              Iniciá sesión
            </Link>
          </>
        );
      }
      return registerErrorMessage(err);
    },
  });

  const loadGoogle = useCallback(() => {
    setGoogle({ state: 'loading' });
    return api.get('/auth/google/pending').then(
      ({ data }) => {
        setGoogle({ state: 'ready', email: data.email });
        setData((d) => ({
          ...d,
          firstName: d.firstName || (data.firstName ?? ''),
          lastName: d.lastName || (data.lastName ?? ''),
        }));
      },
      (err) => setGoogle({ state: err.response?.status === 404 ? 'expired' : 'failed' })
    );
  }, [setData]);

  const startsWithGoogle = params.get('google') === '1';
  useEffect(() => {
    if (startsWithGoogle) loadGoogle();
  }, [startsWithGoogle, loadGoogle]);

  return (
    <>
      <Seo title="Registrarse" noindex />
      <form id="registro" {...formProps} className="w-full max-w-xl">
        <h1 tabIndex={-1} className="font-serif text-3xl font-bold text-petrol-900 !outline-none">
          {withGoogle ? 'Completá tu registro' : 'Registrate'}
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

        <div role="status">
          {google?.state === 'loading' && <p className={noticeClass}>Trayendo tus datos de Google…</p>}
          {google?.state === 'expired' && !formError && <p className={noticeClass}>{GOOGLE_EXPIRED}</p>}
          {google?.state === 'failed' && (
            <div className={noticeClass}>
              <p>No pudimos traer tus datos de Google. Revisá tu conexión.</p>
              <button type="button" onClick={loadGoogle} className={`mt-2 min-h-11 ${linkClass}`}>
                Reintentar
              </button>
            </div>
          )}
          {withGoogle && (
            <div className={noticeClass}>
              <p className="font-normal">Vas a ingresar con Google, sin otra contraseña. Tu email es:</p>
              <p className="[overflow-wrap:anywhere]">{google.email}</p>
            </div>
          )}
        </div>
        {!withGoogle && google?.state !== 'loading' && <GoogleButton intent="login" separator />}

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
            {!withGoogle && (
              <Field
                {...bind('email')}
                label="Email"
                hint="Lo vas a usar para iniciar sesión."
                type="email"
                autoComplete="email"
                autoCapitalize="none"
              />
            )}
          </div>
        </fieldset>

        {!withGoogle && (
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
        )}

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
              <strong>Dónde se guardan:</strong> en servidores de Estados Unidos.
            </p>
            <p>
              <NewTabLink to="/privacidad">Leé la política de privacidad</NewTabLink>
            </p>
          </div>
          <Consent {...bindCheck('acceptTerms')} required label="Acepto los términos y condiciones.">
            <NewTabLink to="/terminos">Leé los términos y condiciones</NewTabLink>
          </Consent>
          <Consent
            {...bindCheck('consent')}
            required
            label="Acepto que el batallón use mis datos y los guarde en servidores de Estados Unidos."
          >
            Es para lo que explicamos arriba.
          </Consent>
        </fieldset>

        <FormError>{formError}</FormError>

        <button
          className="public-button-primary mt-7 min-h-12 w-full disabled:cursor-wait disabled:opacity-70"
          disabled={sending || google?.state === 'loading'}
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
