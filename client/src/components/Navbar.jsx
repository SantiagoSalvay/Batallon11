import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { EMBLEMA } from '../lib/stageAssets.js';
import { useEscape } from '../lib/useEscape.js';
import { usePageBackground } from '../context/PageBackgroundContext.jsx';

const links = [
  { target: 'top', label: 'Inicio' },
  { target: 'quienes-somos', label: 'Quiénes somos' },
  { target: 'etapas', label: 'Etapas' },
  { target: 'conocenos', label: 'Ubicación' },
  { target: 'contacto', label: 'Contacto' },
];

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
      title={darkMode ? 'Modo claro' : 'Modo oscuro'}
      className={`rounded-md p-2.5 transition-colors ${scrolled ? scrolledClass : idleClass}`}
    >
      {darkMode ? (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
        </svg>
      ) : (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
      )}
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
  // Solo la portada tiene un fondo oscuro detrás de la barra.
  const scrolled = pastTop || location.pathname !== '/';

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

  const linkIdleClass = 'text-white/90 hover:bg-white/10 hover:text-white';
  const linkScrolledClass = darkMode
    ? linkIdleClass
    : 'text-slate-700 hover:bg-petrol-900/10 hover:text-petrol-950';

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 border-b transition-colors duration-300 ${
        scrolled || open ? headerScrolledClass : 'on-petrol border-transparent text-white'
      }`}
    >
      <div className="container-app flex h-16 items-center justify-between">
        <Link
          to="/"
          onClick={(e) => handleNav(e, 'top')}
          className="flex items-center"
          aria-label="Batallón 11, ir al inicio"
        >
          <img
            src={EMBLEMA}
            alt=""
            width="48"
            height="48"
            className="h-12 w-12"
          />
        </Link>

        <div className="flex items-center gap-1">
          <nav aria-label="Principal" className="hidden items-center gap-1 md:flex">
            {links.map((l) => (
              <a
                key={l.target}
                href={`#${l.target}`}
                onClick={(e) => handleNav(e, l.target)}
                className={`rounded-md px-3 py-2 text-sm font-semibold transition-colors ${
                  scrolled ? linkScrolledClass : linkIdleClass
                }`}
              >
                {l.label}
              </a>
            ))}
          </nav>

          <DarkModeToggle scrolled={scrolled || open} darkMode={darkMode} />

          <button
            ref={toggleRef}
            type="button"
            aria-label={open ? 'Cerrar menú' : 'Abrir menú'}
            aria-expanded={open}
            aria-controls="menu-movil"
            className="rounded-md p-2.5 md:hidden"
            onClick={() => setOpen((v) => !v)}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">
              <path
                strokeLinecap="round"
                strokeWidth="2"
                d={open ? 'M6 6l12 12M6 18L18 6' : 'M4 7h16M4 12h16M4 17h16'}
              />
            </svg>
          </button>
        </div>
      </div>

      {open && (
        <nav id="menu-movil" aria-label="Principal" className="menu-movil md:hidden">
          <div className="container-app flex flex-col gap-1 py-4">
            {links.map((l) => (
              <a
                key={l.target}
                href={`#${l.target}`}
                onClick={(e) => handleNav(e, l.target)}
                className={`rounded-md px-3 py-3 font-semibold ${linkScrolledClass}`}
              >
                {l.label}
              </a>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}
