import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { useAuth } from '../context/AuthContext.jsx';
import { GOOGLE_LOGIN_MESSAGES, loginErrorMessage } from '../lib/loginError.js';
import { validateLogin } from '../lib/register.js';
import { safeInternalPath } from '../lib/safeRedirect.js';
import { useAccessCallback } from '../lib/useAccessCallback.js';
import { Field, FormError, PasswordInput, tapLinkClass } from '../components/AccessFields.jsx';
import { useForm } from '../components/family/useForm.js';
import BackLink from '../components/BackLink.jsx';
import GoogleButton from '../components/GoogleButton.jsx';
import Seo from '../components/Seo.jsx';

const noticeClass =
  'mb-5 rounded-md border-l-4 border-petrol-600 bg-papel px-4 py-3 text-sm font-semibold text-petrol-950';

function ContactLink() {
  return (
    <Link to="/" state={{ scrollTo: 'contacto' }} className={tapLinkClass}>
      Contactar al batallón
    </Link>
  );
}

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { callback, link, send } = useAccessCallback();
  const registered = location.state?.registered;

  const [params, setParams] = useSearchParams();
  const [google, setGoogle] = useState(() => params.get('google'));

  // El aviso ya quedó en pantalla: al recargar o compartir la dirección no tiene que repetirse.
  useEffect(() => {
    if (!params.has('google')) return;
    const next = new URLSearchParams(params);
    next.delete('google');
    setParams(next, { replace: true, state: location.state });
  }, [params, setParams, location.state]);

  const [needTotp, setNeedTotp] = useState(false);
  const { formProps, bind, set, formError, sending } = useForm(
    { email: location.state?.email ?? '', password: '', totpCode: '' },
    {
      validate: (data) => validateLogin(data, needTotp),
      send: async ({ email, password, totpCode }) => {
        setGoogle(null);
        try {
          const { redirectTo } = await send((current) =>
            login({ email, password, totpCode: needTotp ? totpCode : undefined, callback: current })
          );
          navigate(safeInternalPath(redirectTo, '/'), { replace: true });
        } catch (err) {
          if (err.response?.data?.code === 'MFA_REQUIRED') setNeedTotp(true);
          else if (err.response?.status === 401) {
            err.fields = [{ field: needTotp ? 'totpCode' : 'password', message: loginErrorMessage(err, needTotp) }];
          }
          throw err;
        }
      },
      // Que falte el código no es un error: aparece el campo para escribirlo.
      failText: (err) => (err.response?.data?.code === 'MFA_REQUIRED' ? null : loginErrorMessage(err)),
    }
  );

  return (
    <>
      <Seo title="Iniciar sesión" noindex />
      <form {...formProps} className="w-full max-w-md">
        <h1
          tabIndex={-1}
          aria-describedby={registered ? 'aviso-registro' : undefined}
          className="mb-7 font-serif text-3xl font-bold text-petrol-900 !outline-none"
        >
          Entrá a tu cuenta
        </h1>

        {registered && (
          <p id="aviso-registro" role="status" className={noticeClass}>
            Recibimos tu registro. Ahora entrá con tu email y tu contraseña. Si ya tenías una cuenta con ese email, usá
            la contraseña de siempre.
          </p>
        )}

        <div role="alert">
          {Object.hasOwn(GOOGLE_LOGIN_MESSAGES, google ?? '') && (
            <div className={noticeClass}>
              <p>{GOOGLE_LOGIN_MESSAGES[google]}</p>
              {google === 'cuenta-existente' && <ContactLink />}
            </div>
          )}
        </div>

        <GoogleButton intent="login" callback={callback} separator />

        <div className="grid gap-5">
          <Field
            {...bind('email')}
            label="Email"
            hint="El que usaste al registrarte."
            type="email"
            autoComplete="username"
            autoCapitalize="none"
          />
          <Field {...bind('password')} as={PasswordInput} label="Contraseña" autoComplete="current-password" />
          {needTotp && (
            <Field
              {...bind('totpCode')}
              onChange={(e) => set('totpCode', e.target.value.replace(/\D/g, ''))}
              label="Código de verificación"
              hint="Son los 6 números que muestra tu app de autenticación."
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              autoFocus
            />
          )}
        </div>

        <FormError>{formError}</FormError>

        <button
          className="public-button-primary mt-7 min-h-12 w-full disabled:cursor-wait disabled:opacity-70"
          disabled={sending}
        >
          {sending ? 'Entrando…' : 'Entrar'}
        </button>

        <div className="mt-6 rounded-md bg-papel px-4 pt-3 text-sm text-slate-700">
          <p>
            <strong>¿Olvidaste tu contraseña?</strong> Todavía no se puede cambiar desde esta página. Hablá con el
            batallón y contales qué te pasa.
          </p>
          <ContactLink />
        </div>

        <p className="mt-4 text-center text-slate-700">
          ¿No tenés cuenta?{' '}
          <Link {...link('/registro')} className={tapLinkClass}>
            Registrate
          </Link>
        </p>
        <div className="mt-2 text-center [&>a]:min-h-12">
          <BackLink to="/">Volver al sitio</BackLink>
        </div>
      </form>
    </>
  );
}
