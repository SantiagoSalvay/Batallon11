import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext.jsx';
import { DURATION, EASE_OUT } from '../lib/motion.js';
import { GOOGLE_LOGIN_MESSAGES, loginErrorMessage } from '../lib/loginError.js';
import { isStaff } from '../lib/roles.js';
import { safeInternalPath } from '../lib/safeRedirect.js';
import { fieldClass, labelClass, linkClass, PasswordInput } from '../components/AccessFields.jsx';
import BackLink from '../components/BackLink.jsx';
import GoogleButton from '../components/GoogleButton.jsx';
import Seo from '../components/Seo.jsx';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = safeInternalPath(location.state?.from?.pathname, '/admin');
  const registered = location.state?.registered;

  const [params, setParams] = useSearchParams();
  const [google, setGoogle] = useState(() => params.get('google'));
  const hasGoogleParam = params.has('google');

  // El aviso ya quedó en pantalla: al recargar o compartir la dirección no tiene que repetirse.
  useEffect(() => {
    if (hasGoogleParam) setParams({}, { replace: true, state: location.state });
  }, [hasGoogleParam, setParams, location.state]);

  const [email, setEmail] = useState(location.state?.email ?? '');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [needTotp, setNeedTotp] = useState(false);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    setGoogle(null);
    setLoading(true);

    try {
      const user = await login(email, password, needTotp ? totpCode : undefined);
      // En el panel, cada rol cae en su pantalla: lo deciden Dashboard y RoleRoute.
      navigate(isStaff(user) ? from : '/mi-familia', { replace: true });
    } catch (err) {
      if (err.response?.data?.code === 'MFA_REQUIRED') {
        setNeedTotp(true);
      } else {
        setError(loginErrorMessage(err, needTotp));
      }
      setLoading(false);
    }
  };

  return (
    <>
      <Seo title="Iniciar sesión" noindex />
      <form onSubmit={submit} className="w-full max-w-md">
        <h1
          tabIndex={-1}
          aria-describedby={registered ? 'aviso-registro' : undefined}
          className="mb-7 font-serif text-3xl font-bold text-petrol-900 !outline-none"
        >
          Iniciá sesión en tu cuenta
        </h1>

        {registered && (
          <p
            id="aviso-registro"
            role="status"
            className="mb-5 rounded-md border-l-4 border-petrol-600 bg-papel px-4 py-3 text-sm font-semibold text-petrol-950"
          >
            Recibimos tu registro. Ingresá con tu email y tu contraseña. Si ya tenías una cuenta con ese email, usá la
            contraseña de siempre.
          </p>
        )}

        <div role="alert">
          {Object.hasOwn(GOOGLE_LOGIN_MESSAGES, google ?? '') && (
            <div className="mb-5 rounded-md border-l-4 border-petrol-600 bg-papel px-4 py-3 text-sm font-semibold text-petrol-950">
              <p>{GOOGLE_LOGIN_MESSAGES[google]}</p>
              {google === 'cuenta-existente' && (
                <Link to="/" state={{ scrollTo: 'contacto' }} className={`mt-2 inline-block ${linkClass}`}>
                  Contactar al batallón
                </Link>
              )}
            </div>
          )}
          {error && (
            <motion.p
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: DURATION.fast, ease: EASE_OUT }}
              className="mb-5 rounded-md border-l-4 border-rojo bg-red-50 px-4 py-3 text-sm font-semibold text-red-800"
            >
              {error}
            </motion.p>
          )}
        </div>

        <GoogleButton intent="login" separator />

        <label htmlFor="email" className={labelClass}>Email</label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          autoCapitalize="none"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={fieldClass}
        />

        <label htmlFor="password" className={`${labelClass} mt-5`}>Contraseña</label>
        <PasswordInput
          id="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        {needTotp && (
          <>
            <label htmlFor="totp" className={`${labelClass} mt-5`}>Código de verificación</label>
            <input
              id="totp"
              name="totp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              autoFocus
              aria-describedby="totp-ayuda"
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
              className={fieldClass}
            />
            <p id="totp-ayuda" className="mt-1.5 text-sm text-slate-600">
              Son los 6 números que muestra tu app de autenticación.
            </p>
          </>
        )}

        <button className="public-button-primary mt-7 min-h-12 w-full disabled:cursor-wait disabled:opacity-70" disabled={loading}>
          {loading ? 'Ingresando…' : 'Iniciar sesión'}
        </button>

        <p className="mt-6 text-center text-slate-700">
          ¿No tenés cuenta?{' '}
          <Link to="/registro" className={linkClass}>
            Registrate
          </Link>
        </p>
        <div className="mt-6 text-center">
          <BackLink to="/">Volver al sitio</BackLink>
        </div>
      </form>
    </>
  );
}
