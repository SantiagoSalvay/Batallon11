import { useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { BRAND_LOGO, EMBLEMA } from '../lib/stageAssets.js';
import { PAGES } from '../lib/seoPages.js';
import { SOCIAL_LINKS } from '../lib/social.js';
import { useCookieConsent } from '../context/CookieConsentContext.jsx';

// Atajos al login, además del botón de la barra.
const LOGIN_PATH = '/iniciar-sesion';
const MOBILE_BREAKPOINT = 768;

const INFO_LINKS = [
  { target: 'top', label: 'Inicio' },
  { target: 'quienes-somos', label: 'Quiénes somos' },
  { target: 'etapas', label: 'Etapas' },
  { target: 'eventos', label: 'Eventos' },
  { target: 'conocenos', label: 'Ubicación' },
  { target: 'contacto', label: 'Contacto' },
];

const LEGAL_LINKS = [
  { to: '/privacidad', label: 'Privacidad' },
  { to: '/cookies', label: 'Cookies' },
  { to: '/terminos', label: 'Términos y condiciones' },
  { to: '/imagenes', label: 'Uso de imágenes' },
];

function scrollToTarget(target) {
  if (target === 'top') {
    window.scrollTo({ top: 0 });
    return;
  }
  document.getElementById(target)?.scrollIntoView({ block: 'start' });
}

export default function Footer() {
  const navigate = useNavigate();
  const location = useLocation();
  const { openPreferences } = useCookieConsent();

  // Ctrl+Shift+L abre el inicio de sesión desde cualquier parte del sitio.
  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey && e.shiftKey && (e.key === 'L' || e.key === 'l')) {
        e.preventDefault();
        navigate(LOGIN_PATH);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate]);

  // En celular no hay atajo de teclado: el emblema del pie hace de botón.
  const handleEmblemaClick = () => {
    if (window.innerWidth < MOBILE_BREAKPOINT) {
      navigate(LOGIN_PATH);
    }
  };

  const handleNavClick = (target) => {
    if (location.pathname !== '/') {
      navigate('/', { state: { scrollTo: target } });
      return;
    }
    scrollToTarget(target);
  };

  const linkClass = 'inline-flex min-h-12 min-w-12 max-w-full flex-wrap items-center gap-x-1.5 text-left [overflow-wrap:anywhere] text-white/90 transition-colors hover:text-white hover:underline';

  return (
    <footer className="on-petrol bg-petrol-950 text-white">
      <div className="container-app grid gap-y-10 py-12 md:grid-cols-3 md:gap-10 md:py-16 lg:grid-cols-[1.4fr_0.7fr_1fr_1fr]">
        <div className="md:col-span-3 lg:col-span-1">
          <div className="flex flex-wrap items-center gap-4">
            <img src={BRAND_LOGO} alt="" width="128" height="128" loading="lazy" className="h-28 w-28 md:h-32 md:w-32" />
            <img
              src={EMBLEMA}
              alt="Emblema de los Exploradores Argentinos de Don Bosco"
              width="72"
              height="72"
              loading="lazy"
              onClick={handleEmblemaClick}
              draggable={false}
              className="h-[72px] w-[72px] select-none"
            />
          </div>
          <p className="mt-5 font-serif text-xl font-bold">Batallón 11 Gral. José María Paz</p>
          <p className="mt-2 max-w-md text-sm leading-6 text-white/90">
            Exploradores Argentinos de Don Bosco. Comunidad, formación, aventura
            y servicio.
          </p>
          <p className="mt-5 font-serif text-2xl font-bold text-petrol-300">Siempre Listo</p>
        </div>

        <nav aria-label="Secciones del sitio">
          <h2 className="font-serif font-bold">El sitio</h2>
          <ul className="mt-2 text-sm">
            {INFO_LINKS.map((l) => (
              <li key={l.target}>
                <button type="button" onClick={() => handleNavClick(l.target)} className={linkClass}>
                  {l.label}
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0">
          <h2 className="font-serif font-bold">Contacto</h2>
          <ul className="mt-2 text-sm">
            <li>
              <a href="mailto:contacto@batallon11.com" className={linkClass}>
                contacto@batallon11.com
              </a>
            </li>
            {SOCIAL_LINKS.map((social) => (
              <li key={social.href}>
                <a href={social.href} target="_blank" rel="noopener noreferrer" className={linkClass}>
                  {social.label} <span className="text-white/75">{social.handle}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>

        <nav aria-label="Legal">
          <h2 className="font-serif font-bold">Legal</h2>
          <ul className="mt-2 text-sm">
            {LEGAL_LINKS.filter((l) => PAGES.some((p) => p.path === l.to)).map((l) => (
              <li key={l.to}>
                <Link to={l.to} className={linkClass}>
                  {l.label}
                </Link>
              </li>
            ))}
            <li>
              <button type="button" onClick={openPreferences} className={linkClass}>
                Cambiar preferencias de cookies
              </button>
            </li>
          </ul>
        </nav>
      </div>

      <div className="container-app border-t border-white/10 py-5 text-sm text-white/80">
        {new Date().getFullYear()} Batallón 11, Exploradores Argentinos de Don Bosco.
      </div>
    </footer>
  );
}
