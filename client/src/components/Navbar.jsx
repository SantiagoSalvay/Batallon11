import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { EMBLEMA } from '../lib/stageAssets.js';
import { useEscape } from '../lib/useEscape.js';
import { useAuth } from '../context/AuthContext.jsx';
import { usePageBackground } from '../context/PageBackgroundContext.jsx';
import { mayHaveSession } from '../services/api.js';

const links = [
  { target: 'top', label: 'Inicio' },
  { target: 'quienes-somos', label: 'Quiénes somos' },
  { target: 'etapas', label: 'Etapas' },
  { target: 'eventos', label: 'Eventos' },
  { target: 'conocenos', label: 'Ubicación' },
  { target: 'contacto', label: 'Contacto' },
];

const LOGIN = { to: '/iniciar-sesion', label: 'Entrar' };
const REGISTER = { to: '/registro', label: 'Registrarse' };
const FAMILY = { to: '/mi-familia', label: 'Mi familia' };

function scrollToTarget(target) {
  if (target === 'top') {
    window.scrollTo({ top: 0 });
    return;
  }
  document.getElementById(target)?.scrollIntoView({ block: 'start' });
}

function DarkModeToggle({ scrolled, darkMode }) {
  const { toggleDarkMode } = usePageBackground();

  const idleClass = 'text-white/90 hover:bg-white/10 hover:text-white';
  const scrolledClass = darkMode ? idleClass : 'text-slate-700 hover:bg-petrol-900/10 hover:text-petrol-950';

  return (
    <button
      type="button"
      onClick={toggleDarkMode}
      aria-label={darkMode ? 'Modo claro' : 'Modo oscuro'}
      className={`flex min-h-12 items-center gap-1.5 rounded-md px-[8px] text-sm font-semibold transition-colors ${scrolled ? scrolledClass : idleClass}`}
    >
      {darkMode ? (
        <svg className="letra:hidden" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
        </svg>
      ) : (
        <svg className="letra:hidden" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
      )}
      {darkMode ? 'Claro' : 'Oscuro'}
    </button>
  );
}

export default function Navbar() {
  const [pastTop, setPastTop] = useState(false);
  const [open, setOpen] = useState(false);
  const toggleRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { darkMode } = usePageBackground();
  const { user, loading, logout } = useAuth();
  const member = user?.role === 'MEMBER' ? user : null;
  // Con una sesión por confirmar, los botones guardan el lugar pero no se muestran.
  const accountClass = loading && mayHaveSession() ? 'invisible' : '';
  // Solo la portada tiene un fondo oscuro detrás de la barra.
  const scrolled = pastTop || location.pathname !== '/';

  const solid = scrolled || open;

  useEffect(() => {
    const onScroll = () => setPastTop(window.scrollY > 20);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEscape(
    open &&
      (() => {
        setOpen(false);
        toggleRef.current?.focus();
      })
  );

  const handleNav = (e, target) => {
    e.preventDefault();
    setOpen(false);

    if (location.pathname !== '/') {
      navigate('/', { state: { scrollTo: target } });
      return;
    }
    scrollToTarget(target);
  };

  const headerScrolledClass = darkMode
    ? 'border-noche-700 bg-noche-950 text-white'
    : 'border-slate-200 bg-papel text-petrol-950';

  const linkIdleClass = 'text-white/90 hover:text-white after:bg-sol';
  // Sobre la barra clara el amarillo no contrasta: el subrayado va en petróleo.
  const linkScrolledClass = darkMode
    ? linkIdleClass
    : 'text-slate-700 hover:text-petrol-950 after:bg-petrol-600';
  const mobileLinkClass = darkMode
    ? 'text-white/90 hover:bg-white/10 hover:text-white'
    : 'text-slate-700 hover:bg-petrol-900/10 hover:text-petrol-950';

  const outlineClass = `inline-flex min-h-12 items-center whitespace-nowrap rounded-md border px-3.5 py-2 text-sm font-bold transition-colors ${
    solid && !darkMode
      ? 'border-petrol-900 text-petrol-900 hover:bg-petrol-900 hover:text-white'
      : 'border-white/60 text-white hover:bg-white hover:text-petrol-950'
  }`;

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 border-b transition-colors duration-300 ${
        solid ? headerScrolledClass : 'on-petrol border-transparent text-white'
      }`}
    >
      <div className="container-app flex h-16 items-center justify-between">
        <Link
          to="/"
          onClick={(e) => handleNav(e, 'top')}
          className="flex shrink-0 items-center"
          aria-label="Batallón 11, ir al inicio"
        >
          <img src={EMBLEMA} alt="" width="48" height="48" className="h-[48px] w-[48px] shrink-0" />
        </Link>

        <div className="flex items-center gap-1">
          <nav aria-label="Principal" className="hidden items-center lg:flex xl:gap-1">
            {links.map((l) => (
              <a
                key={l.target}
                href={`#${l.target}`}
                onClick={(e) => handleNav(e, l.target)}
                className={`relative inline-flex min-h-12 items-center whitespace-nowrap rounded-md px-2 text-sm font-semibold transition-colors after:absolute after:inset-x-2 after:bottom-1.5 after:h-0.5 after:origin-left after:scale-x-0 after:transition-transform after:duration-300 hover:after:scale-x-100 focus-visible:after:scale-x-100 xl:px-3 xl:after:inset-x-3 ${
                  solid ? linkScrolledClass : linkIdleClass
                }`}
              >
                {l.label}
              </a>
            ))}
          </nav>

          <DarkModeToggle scrolled={solid} darkMode={darkMode} />

          <div className={`ml-2 hidden items-center gap-2 lg:flex ${accountClass}`}>
            {member ? (
              <>
                <Link to={FAMILY.to} className="public-button-sol whitespace-nowrap border border-transparent px-3.5 py-2 hover:bg-petrol-300">
                  {FAMILY.label}
                </Link>
                <button type="button" onClick={logout} className={outlineClass}>
                  Cerrar sesión
                </button>
              </>
            ) : (
              <>
                <Link to={LOGIN.to} className={outlineClass}>
                  {LOGIN.label}
                </Link>
                <Link
                  to={REGISTER.to}
                  className="public-button-sol whitespace-nowrap border border-transparent px-3.5 py-2 hover:bg-petrol-300"
                >
                  {REGISTER.label}
                </Link>
              </>
            )}
          </div>

          <button
            ref={toggleRef}
            type="button"
            aria-expanded={open}
            aria-controls="menu-movil"
            className="flex min-h-12 items-center gap-1.5 rounded-md px-[8px] text-sm font-bold lg:hidden"
            onClick={() => setOpen((v) => !v)}
          >
            <svg className="letra:hidden" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">
              <path
                strokeLinecap="round"
                strokeWidth="2"
                d={open ? 'M6 6l12 12M6 18L18 6' : 'M4 7h16M4 12h16M4 17h16'}
              />
            </svg>
            {open ? 'Cerrar' : 'Menú'}
          </button>
        </div>
      </div>

      {open && (
        <nav id="menu-movil" aria-label="Principal" className="menu-movil max-h-[calc(100svh-4rem)] overflow-y-auto lg:hidden">
          <div className="container-app flex flex-col gap-1 py-4">
            {links.map((l) => (
              <a
                key={l.target}
                href={`#${l.target}`}
                onClick={(e) => handleNav(e, l.target)}
                className={`flex min-h-12 items-center rounded-md px-3 font-semibold ${mobileLinkClass}`}
              >
                {l.label}
              </a>
            ))}
            <div
              className={`mt-3 grid grid-cols-2 items-center gap-3 letra:grid-cols-1 border-t pt-5 ${darkMode ? 'border-noche-700' : 'border-slate-200'} ${accountClass}`}
            >
              {member ? (
                <>
                  <Link to={FAMILY.to} onClick={() => setOpen(false)} className="public-button-sol hover:bg-petrol-300">
                    {FAMILY.label}
                  </Link>
                  <button type="button" onClick={logout} className="public-button-outline !w-full">
                    Cerrar sesión
                  </button>
                </>
              ) : (
                <>
                  <Link to={LOGIN.to} className="public-button-outline !w-full">
                    {LOGIN.label}
                  </Link>
                  <Link to={REGISTER.to} className="public-button-sol hover:bg-petrol-300">
                    {REGISTER.label}
                  </Link>
                </>
              )}
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}
