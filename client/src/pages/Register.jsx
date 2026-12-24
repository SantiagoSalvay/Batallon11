import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from '../services/api.js';
import {
  isMinor,
  MIN_BIRTH_DATE,
  registerErrorMessage,
  todayInCordoba,
  validateRegister,
} from '../lib/register.js';
import { fieldClass, labelClass, PasswordInput } from '../components/AccessFields.jsx';
import BackLink from '../components/BackLink.jsx';
import Seo from '../components/Seo.jsx';
import LEGAL from '../../../shared/legal.json';

const NO_CONSENTS = { acceptTerms: false, consent: false, photoConsent: false };

const EMPTY = {
  firstName: '',
  lastName: '',
  dni: '',
  birthDate: '',
  address: '',
  guardianName: '',
  guardianPhone: '',
  phone: '',
  email: '',
  password: '',
  passwordConfirm: '',
  ...NO_CONSENTS,
};

const legendClass = 'mb-4 w-full border-b border-slate-200 pb-2 font-serif text-lg font-bold text-petrol-900';
const gridClass = 'grid gap-5 sm:grid-cols-2';

function FieldError({ id, children }) {
  if (!children) return null;
  return (
    <p id={`${id}-error`} className="mt-1.5 text-sm font-semibold text-red-800">
      {children}
    </p>
  );
}

function Field({ id, label, hint, error, wide = false, as: Input = 'input', ...props }) {
  const describedBy = [hint && `${id}-ayuda`, error && `${id}-error`].filter(Boolean).join(' ');
  return (
    <div className={wide ? 'sm:col-span-2' : undefined}>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <Input
        id={id}
        name={id}
        required
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className={fieldClass}
        {...props}
      />
      {hint && (
        <p id={`${id}-ayuda`} className="mt-1.5 text-sm text-slate-600">
          {hint}
        </p>
      )}
      <FieldError id={id}>{error}</FieldError>
    </div>
  );
}

/** Pestaña nueva: salir de la página haría perder lo escrito. */
function NewTabLink({ to, children }) {
  return (
    <a
      href={to}
      target="_blank"
      rel="noopener"
      className="font-semibold text-petrol-600 underline underline-offset-4 hover:text-petrol-900"
    >
      {children} (se abre en otra pestaña)
    </a>
  );
}

function Consent({ id, label, error, children, ...props }) {
  return (
    <div className="mt-5">
      <label className="flex cursor-pointer gap-3 font-semibold text-petrol-950">
        <input
          id={id}
          name={id}
          type="checkbox"
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-ayuda${error ? ` ${id}-error` : ''}`}
          className="mt-0.5 h-5 w-5 shrink-0 accent-petrol-600"
          {...props}
        />
        {label}
      </label>
      <p id={`${id}-ayuda`} className="ml-8 mt-1 text-sm leading-6 text-slate-700">
        {children}
      </p>
      <FieldError id={id}>{error}</FieldError>
    </div>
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
        ¿Ya tenés cuenta?{' '}
        <Link
          to="/iniciar-sesion"
          className="font-bold text-petrol-600 underline underline-offset-4 hover:text-petrol-900"
        >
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
  const [data, setData] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [sending, setSending] = useState(false);
  // Cambia en cada envío con errores: vuelve a llevar el foco aunque sean los mismos.
  const [failure, setFailure] = useState(null);
  const minor = isMinor(data.birthDate);

  useEffect(() => {
    if (failure) document.querySelector('#registro [aria-invalid]')?.focus();
  }, [failure]);

  const change = (e) => {
    const { name, type, checked, value } = e.target;
    setData((d) => ({ ...d, [name]: type === 'checkbox' ? checked : value }));
    // Las casillas dicen otra cosa si el que acepta es el adulto: hay que volver a marcarlas.
    if (name === 'birthDate' && isMinor(value) !== minor) setData((d) => ({ ...d, ...NO_CONSENTS }));
    setErrors((current) => ({ ...current, [name]: undefined }));
  };

  const bind = (id) => ({ id, value: data[id], onChange: change, error: errors[id] });
  const bindCheck = (id) => ({ id, checked: data[id], onChange: change, error: errors[id] });

  const showErrors = (next) => {
    setErrors(next);
    setFailure({});
  };

  const submit = async (e) => {
    e.preventDefault();
    if (sending) return;
    setFormError(null);
    const invalid = validateRegister(data);
    if (Object.keys(invalid).length) {
      showErrors(invalid);
      return;
    }
    setErrors({});
    setSending(true);

    const { guardianName, guardianPhone, ...body } = data;
    try {
      // Garantiza que la cookie CSRF exista antes de un POST que la exige.
      await api.get('/auth/prepare').catch(() => {});
      await api.post('/auth/register', minor ? { ...body, guardianName, guardianPhone } : body);
      navigate('/iniciar-sesion', { replace: true, state: { registered: true, email: data.email.trim() } });
    } catch (err) {
      const list = err.response?.status === 400 ? (err.response.data?.errors ?? []) : [];
      const isVisible = ({ field }) => document.getElementById(field);
      const hidden = list.filter((item) => !isVisible(item));
      if (!list.length) setFormError(registerErrorMessage(err));
      else if (hidden.length) setFormError(hidden.map((item) => item.message).join(' '));
      showErrors(Object.fromEntries(list.filter(isVisible).map(({ field, message }) => [field, message])));
      setSending(false);
    }
  };

  return (
    <>
      <Seo title="Registrarse" noindex />
      <form id="registro" onSubmit={submit} noValidate className="w-full max-w-xl">
        <h1 tabIndex={-1} className="font-serif text-3xl font-bold text-petrol-900 !outline-none">
          Registrate
        </h1>
        <p className="mb-7 mt-2 text-slate-700">Todos los datos son obligatorios. Solo la autorización para publicar fotos es opcional.</p>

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

        <p role="status" className={minor ? 'mt-7 text-sm font-semibold text-petrol-900' : undefined}>
          {minor && 'Como sos menor de 18 años, necesitamos los datos de un adulto responsable.'}
        </p>
        {minor && (
          <fieldset className="mt-4">
            <legend className={legendClass}>Adulto responsable</legend>
            <div className={gridClass}>
              <Field {...bind('guardianName')} label="Nombre y apellido del adulto" autoComplete="off" />
              <Field {...bind('guardianPhone')} label="Celular del adulto" type="tel" autoComplete="off" />
            </div>
          </fieldset>
        )}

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
          {minor && (
            <p className="mt-5 text-sm font-semibold text-petrol-900">
              Esta parte la tiene que completar el adulto responsable.
            </p>
          )}
          <Consent
            {...bindCheck('acceptTerms')}
            required
            label={
              minor
                ? 'Soy el adulto responsable y acepto los términos y condiciones.'
                : 'Acepto los términos y condiciones.'
            }
          >
            <NewTabLink to="/terminos">Leé los términos y condiciones</NewTabLink>
          </Consent>
          <Consent
            {...bindCheck('consent')}
            required
            label={
              minor
                ? 'Soy el adulto responsable y acepto que el batallón use estos datos y los guarde en servidores de Estados Unidos.'
                : 'Acepto que el batallón use mis datos y los guarde en servidores de Estados Unidos.'
            }
          >
            Es para lo que explicamos arriba.
          </Consent>
          <Consent
            {...bindCheck('photoConsent')}
            label={
              minor
                ? 'Opcional: soy el adulto responsable y autorizo a publicar fotos en las que aparezca el menor.'
                : 'Opcional: autorizo a publicar fotos en las que aparezca.'
            }
          >
            Si no la marcás, el registro sigue igual. Podés retirar el permiso cuando quieras.{' '}
            <NewTabLink to="/imagenes">Leé cómo usamos las imágenes</NewTabLink>
          </Consent>
        </fieldset>

        <div role="alert">
          {formError && (
            <p className="mt-6 rounded-md border-l-4 border-rojo bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
              {formError}
            </p>
          )}
        </div>

        <button
          className="public-button-primary mt-7 min-h-12 w-full disabled:cursor-wait disabled:opacity-70"
          disabled={sending}
        >
          {sending ? 'Enviando…' : 'Registrarme'}
        </button>

        <p className="mt-6 text-center text-slate-700">
          ¿Ya tenés cuenta?{' '}
          <Link
            to="/iniciar-sesion"
            className="font-bold text-petrol-600 underline underline-offset-4 hover:text-petrol-900"
          >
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
