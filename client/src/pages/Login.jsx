import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { BRAND_LOGO } from '../lib/stageAssets.js';
import { loginErrorMessage } from '../lib/loginError.js';
import { safeInternalPath } from '../lib/safeRedirect.js';
import BackLink from '../components/BackLink.jsx';
import Seo from '../components/Seo.jsx';

// text-base: con menos de 16px, el iPhone hace zoom al tocar el campo.
const field =
  'w-full rounded-md border border-slate-400 bg-white px-4 py-3 text-base text-petrol-950 placeholder-slate-500';
const label = 'mb-1.5 block text-sm font-semibold text-petrol-950';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = safeInternalPath(location.state?.from?.pathname, '/admin');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [totpCode, setTotpCode] = useState('');
  const [needTotp, setNeedTotp] = useState(false);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      await login(email, password, needTotp ? totpCode : undefined);
      // Cada rol cae en su pantalla: lo deciden Dashboard y RoleRoute.
      navigate(from, { replace: true });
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
    <main className="public-site grid min-h-screen place-items-center bg-petrol-900 px-4 py-10">
      <Seo title="Ingreso al panel" noindex />
      <form onSubmit={submit} className="w-full max-w-md rounded-lg bg-white p-6 sm:p-9">
        <div className="mb-7 flex items-center gap-4">
          <img src={BRAND_LOGO} alt="" width="64" height="64" className="h-16 w-16 object-contain" />
          <div>
            <h1 className="font-serif text-2xl font-bold text-petrol-900">Ingreso al panel</h1>
            <p className="text-sm text-slate-600">Administración y coordinadores</p>
          </div>
        </div>

        <div role="alert">
          {error && (
            <p className="mb-5 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">
              {error}
            </p>
          )}
        </div>

        <label htmlFor="email" className={label}>Email</label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          autoCapitalize="none"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={field}
        />

        <label htmlFor="password" className={`${label} mt-5`}>Contraseña</label>
        <div className="relative">
          <input
            id="password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck="false"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={`${field} pr-14`}
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-md text-slate-600 hover:text-petrol-900"
          >
            {showPassword ? (
              <EyeOff className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Eye className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>

        {needTotp && (
          <>
            <label htmlFor="totp" className={`${label} mt-5`}>Código de verificación</label>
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
              className={field}
            />
            <p id="totp-ayuda" className="mt-1.5 text-sm text-slate-600">
              Son los 6 números que muestra tu app de autenticación.
            </p>
          </>
        )}

        <button className="public-button-primary mt-7 w-full disabled:cursor-wait disabled:opacity-70" disabled={loading}>
          {loading ? 'Ingresando…' : 'Ingresar'}
        </button>

        <div className="mt-6 text-center">
          <BackLink to="/">Volver al sitio</BackLink>
        </div>
      </form>
    </main>
  );
}
