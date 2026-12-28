import { Suspense, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { motion } from 'framer-motion';
import {
  CalendarDays,
  ClipboardCheck,
  ExternalLink,
  FileText,
  IdCard,
  Images,
  Layers,
  LayoutDashboard,
  LogOut,
  Moon,
  Shirt,
  Sun,
  Users,
  UsersRound,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { usePageBackground } from '../context/PageBackgroundContext.jsx';
import { BRAND_LOGO, logoForStage } from '../lib/stageAssets.js';
import { EASE_OUT } from '../lib/motion.js';
import { localStageBySlug } from '../lib/stages.js';
import { panelHome, roleInfo } from '../lib/roles.js';
import { api } from '../services/api.js';
import Seo from '../components/Seo.jsx';
import SkipLink from '../components/SkipLink.jsx';

const HOME = { to: '/admin', label: 'Inicio', end: true, Icon: LayoutDashboard };

const EDITOR_GROUPS = [
  { items: [HOME] },
  {
    title: 'Todo el batallón',
    items: [
      { to: '/admin/publicaciones', label: 'Publicaciones', Icon: FileText },
      { to: '/admin/galeria', label: 'Fotos', Icon: Images },
      { to: '/admin/eventos', label: 'Eventos', Icon: CalendarDays },
    ],
  },
  {
    title: 'Cada etapa',
    items: [
      { to: '/admin/publicaciones-etapa', label: 'Publicaciones de etapa', Icon: Layers },
      { to: '/admin/galeria-etapa', label: 'Fotos de etapa', Icon: Images },
    ],
  },
];

const MEMBERS = { to: '/admin/registrados', label: 'Registrados', Icon: Users };
const ATTENDANCE = { to: '/admin/asistencia', label: 'Asistencia', Icon: ClipboardCheck };
const UNIFORMS = { to: '/admin/uniformes', label: 'Uniformes', Icon: Shirt };
const ADMIN_GROUPS = [
  ...EDITOR_GROUPS,
  {
    title: 'Personas',
    items: [
      { to: '/admin/verificar', label: 'Por verificar', Icon: IdCard, counts: true },
      MEMBERS,
      { to: '/admin/chicos', label: 'Chicos', Icon: UsersRound },
      ATTENDANCE,
      UNIFORMS,
    ],
  },
];

const COORDINATOR_GROUPS = [
  { items: [HOME, { to: '/admin/chicos', label: 'Mis chicos', Icon: UsersRound }, ATTENDANCE] },
  {
    title: 'Mi etapa',
    items: [
      { to: '/admin/publicaciones-etapa', label: 'Publicaciones', Icon: FileText },
      { to: '/admin/galeria-etapa', label: 'Fotos', Icon: Images },
    ],
  },
];

// En el celular algunas pantallas comparten botón: adentro hay pestañas.
const EDITOR_TABS = [
  HOME,
  ...EDITOR_GROUPS[1].items,
  { to: '/admin/publicaciones-etapa', also: ['/admin/galeria-etapa'], label: 'Etapas', Icon: Layers },
];

const PEOPLE_TAB = {
  ...MEMBERS,
  label: 'Personas',
  also: ['/admin/verificar', '/admin/chicos', '/admin/asistencia', '/admin/uniformes'],
  counts: true,
};

const MENUS = {
  ADMIN: { groups: ADMIN_GROUPS, tabs: [...EDITOR_TABS, PEOPLE_TAB] },
  EDITOR: { groups: EDITOR_GROUPS, tabs: EDITOR_TABS },
  COORDINATOR: { groups: COORDINATOR_GROUPS, tabs: COORDINATOR_GROUPS.flatMap((g) => g.items) },
  UNIFORMS: { groups: [{ items: [UNIFORMS] }], tabs: [UNIFORMS] },
};

function PendingBadge({ count, className }) {
  if (!count) return null;
  return (
    <span className={`rounded-full bg-sol px-2 text-sm font-bold text-petrol-950 ${className}`}>
      {count}
      <span className="sr-only"> por verificar</span>
    </span>
  );
}

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const { darkMode, toggleDarkMode } = usePageBackground();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();

  const [pending, setPending] = useState(0);
  const isAdmin = user?.role === 'ADMIN';

  // Al cambiar de pantalla, y cuando "Por verificar" avisa que decidió una.
  useEffect(() => {
    if (!isAdmin) return undefined;
    const load = () =>
      api.get('/verifications/count').then(({ data }) => setPending(data.pending)).catch(() => {});
    load();
    window.addEventListener('b11:verificaciones', load);
    return () => window.removeEventListener('b11:verificaciones', load);
  }, [isAdmin, pathname]);

  const isCoordinator = user?.role === 'COORDINATOR';
  const stage = isCoordinator ? localStageBySlug(user?.stageSlug) : null;
  const { groups, tabs } = MENUS[user?.role] ?? { groups: [], tabs: [] };
  const current = groups.flatMap((g) => g.items).find(({ to }) => to === pathname.replace(/\/+$/, ''));
  const role = roleInfo(user?.role).label;
  const emblem = logoForStage(stage) || BRAND_LOGO;
  const ThemeIcon = darkMode ? Sun : Moon;
  const themeLabel = darkMode ? 'Modo claro' : 'Modo oscuro';

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname, search]);

  const onLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div
      className={`public-site panel min-h-screen lg:grid lg:grid-cols-[17rem_minmax(0,1fr)] ${
        darkMode ? 'page-dark bg-noche-950 text-white' : 'bg-papel text-petrol-950'
      }`}
    >
      <Seo title={current ? `${current.label}, Administración` : 'Administración'} noindex />
      <SkipLink />

      {/* Escritorio: todas las opciones a la vista */}
      <aside className="on-petrol sticky top-0 hidden h-screen flex-col overflow-y-auto bg-petrol-950 p-5 text-white lg:flex">
        <Link to={panelHome(user)} className="flex items-center gap-3 rounded-md">
          <img src={emblem} alt="" className="h-12 w-12 shrink-0 object-contain" />
          <span className="leading-tight">
            <span className="block font-serif text-lg font-bold">
              {stage ? stage.name : 'Batallón 11'}
            </span>
            <span className="text-sm text-petrol-300">
              {stage ? 'Batallón 11' : 'Panel del sitio'}
            </span>
          </span>
        </Link>

        <nav aria-label="Panel" className="mt-8 flex-1 space-y-6">
          {groups.map((group) => (
            <div key={group.title ?? 'inicio'}>
              {group.title && (
                <p className="mb-1.5 px-3 text-sm font-semibold text-petrol-300">{group.title}</p>
              )}
              <ul className="space-y-1">
                {group.items.map(({ to, end, label, Icon, counts }) => (
                  <li key={to}>
                    <NavLink to={to} end={end} className="panel-nav">
                      <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                      {label}
                      {counts && <PendingBadge count={pending} className="ml-auto" />}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <div className="mt-6 border-t border-white/15 pt-4">
          <p className="px-3 text-sm font-bold">{role}</p>
          <p className="truncate px-3 text-sm text-petrol-300" title={user?.email}>
            {user?.email}
          </p>
          <div className="mt-3 space-y-1">
            <Link to={stage ? `/etapas/${stage.slug}` : '/'} className="panel-nav">
              <ExternalLink className="h-5 w-5" aria-hidden="true" />
              Ver el sitio
            </Link>
            <button type="button" onClick={toggleDarkMode} className="panel-nav">
              <ThemeIcon className="h-5 w-5" aria-hidden="true" />
              {themeLabel}
            </button>
            <button type="button" onClick={onLogout} className="panel-nav">
              <LogOut className="h-5 w-5" aria-hidden="true" />
              Cerrar sesión
            </button>
          </div>
        </div>
      </aside>

      {/* Celular: quién soy arriba, navegación al alcance del pulgar abajo. Con la letra muy agrandada (la misma
          cuenta que `letra:`) `top` queda negativo: ocupa más de un renglón y tiene que irse al bajar. */}
      <header className="on-petrol sticky top-[min(0px,calc((100vw-32px-17.5rem)*999))] z-30 flex min-h-16 flex-wrap items-center gap-x-2 bg-petrol-950 px-3 py-0.5 text-white lg:hidden">
        <img src={emblem} alt="" className="h-10 w-10 shrink-0 object-contain max-[359px]:hidden" />
        <p className="max-w-full flex-1 leading-tight">
          <span className="block font-serif font-bold leading-tight">
            {stage ? stage.name : 'Batallón 11'}
          </span>
          <span className="block text-xs text-petrol-300">
            {role}
          </span>
        </p>
        <div className="ml-auto flex gap-2">
          <Link to={stage ? `/etapas/${stage.slug}` : '/'} className="panel-mini">
            <ExternalLink className="h-5 w-5" aria-hidden="true" />
            Sitio
          </Link>
          <button type="button" onClick={toggleDarkMode} aria-label={themeLabel} className="panel-mini">
            <ThemeIcon className="h-5 w-5" aria-hidden="true" />
            Tema
          </button>
          <button type="button" onClick={onLogout} aria-label="Salir: cerrar sesión" className="panel-mini">
            <LogOut className="h-5 w-5" aria-hidden="true" />
            Salir
          </button>
        </div>
      </header>

      <main id="contenido" tabIndex={-1} className="min-w-0 px-[min(1rem,5vw)] pb-28 pt-6 !outline-none sm:px-8 lg:px-12 lg:py-10">
        <div className="mide-ancho mx-auto max-w-5xl">
          <Suspense fallback={<div className="min-h-[60vh]" />}>
            {/* Sólo por pathname: ?nuevo y ?editar no deben desmontar el formulario. */}
            <motion.div
              key={pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, ease: EASE_OUT }}
            >
              <Outlet />
            </motion.div>
          </Suspense>
        </div>
      </main>

      <nav
        aria-label="Panel"
        className="on-petrol fixed inset-x-0 bottom-0 z-30 flex flex-wrap bg-petrol-950 pb-[env(safe-area-inset-bottom)] text-white lg:hidden"
      >
        {tabs.map(({ to, also, end, label, Icon, counts }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            aria-current={also?.includes(pathname) ? 'page' : undefined}
            className={({ isActive }) =>
              `panel-tab relative ${isActive || also?.includes(pathname) ? 'panel-tab-activa' : ''}`
            }
          >
            <Icon className="h-6 w-6" aria-hidden="true" />
            {label}
            {counts && <PendingBadge count={pending} className="absolute right-1 top-1" />}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
