import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { BRAND_LOGO, EMBLEMA } from '../lib/stageAssets.js';
import { SOCIAL_LINKS } from '../lib/social.js';

// Atajos al login, además del botón de la barra.
const ADMIN_LOGIN_PATH = '/p';
const MOBILE_BREAKPOINT = 768;

const INFO_LINKS = [
  { target: 'top', label: 'Inicio' },
  { target: 'quienes-somos', label: 'Quiénes somos' },
  { target: 'etapas', label: 'Etapas' },
  { target: 'eventos', label: 'Eventos' },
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

export default function Footer() {
  const navigate = useNavigate();
  const location = useLocation();

  // Ctrl+Shift+L abre el acceso al panel desde cualquier parte del sitio.
  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey && e.shiftKey && (e.key === 'L' || e.key === 'l')) {
        e.preventDefault();
        navigate(ADMIN_LOGIN_PATH);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate]);

  // En celular no hay atajo de teclado: el emblema del pie hace de botón.
  const handleEmblemaClick = () => {
    if (window.innerWidth < MOBILE_BREAKPOINT) {
      navigate(ADMIN_LOGIN_PATH);
    }
  };

  const handleNavClick = (target) => {
    if (location.pathname !== '/') {
      navigate('/', { state: { scrollTo: target } });
      return;
    }
    scrollToTarget(target);
  };

  const linkClass = 'inline-block py-1.5 text-white/80 transition-colors hover:text-white';

  return (
    <footer className="on-petrol bg-petrol-950 text-white">
      <div className="container-app grid grid-cols-[1fr_1.4fr] gap-x-6 gap-y-10 py-12 md:grid-cols-[1.4fr_0.8fr_1fr] md:gap-10 md:py-16">
        <div className="col-span-2 md:col-span-1">
          <div className="flex items-center gap-4">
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
          <p className="mt-2 max-w-md text-sm leading-6 text-white/75">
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
                  {social.label} <span className="hidden text-white/60 sm:inline">{social.handle}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="container-app border-t border-white/10 py-5 text-sm text-white/65">
        {new Date().getFullYear()} Batallón 11, Exploradores Argentinos de Don Bosco.
      </div>
    </footer>
  );
}
