import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router';
import { IdCard, Shirt, Tent, UsersRound } from 'lucide-react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { GOOGLE_LINK_MESSAGES, nextStep } from '../lib/family.js';
import { Notice } from '../components/admin/AdminUi.jsx';
import { FamilyUser } from '../components/family/useSend.js';
import { PageBand } from '../components/SectionHeader.jsx';
import Seo from '../components/Seo.jsx';

const HOME = '/mi-familia';
const MY_DATA = '/mi-familia/mis-datos';
const SECTIONS = [
  { to: HOME, end: true, label: 'Mis hijos e hijas', Icon: UsersRound },
  { to: MY_DATA, label: 'Mis datos', Icon: IdCard },
  { to: '/mi-familia/uniformes', label: 'Uniformes', Icon: Shirt },
  { to: '/mi-familia/campamentos', label: 'Campamentos', Icon: Tent },
];

/** La sección de cada formulario. */
const sectionOf = (name) => (['account', 'identity'].includes(name) ? MY_DATA : HOME);

const NEXT_STEP = {
  identity: 'Ahora falta tu DNI (paso 2 de 3).',
  child: 'Ahora cargá los datos de tu hijo o hija (paso 3 de 3).',
};

/** Menú, datos de la familia y formulario abierto: lo comparten todas las secciones. */
export default function FamilyLayout() {
  const { user, refresh } = useAuth();
  // La cuenta con la que se abrió: useSend no manda nada si la sesión pasó a ser de otra.
  const [userId] = useState(user.id);
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const section = SECTIONS.find(({ to }) => to === location.pathname.replace(/\/+$/, '')) ?? SECTIONS[0];
  const path = section.to;
  const [family, setFamily] = useState(null);
  const [failed, setFailed] = useState(false);
  // Cada aviso es de una sección: en otra no se muestra.
  const [lastNotice, setNotice] = useState(() => {
    const google = params.get('google') ?? '';
    return Object.hasOwn(GOOGLE_LINK_MESSAGES, google) ? { ...GOOGLE_LINK_MESSAGES[google], path } : null;
  });
  const notice = lastNotice?.path === path ? lastNotice : null;
  const top = useRef(null);
  const title = useRef(null);

  // El formulario abierto vive en el historial, sin datos en la dirección: así Atrás vuelve a la lista.
  // Al dejarlo, su entrada puede quedar en el historial: si no está en `opened`, se saltea.
  const raw = location.state?.view ?? null;
  const viewKey = raw?.key ?? null;
  const opened = useRef(new Set([viewKey]));
  const currentKey = useRef(viewKey);
  const isClosed = raw !== null && !opened.current.has(viewKey);
  const view = isClosed ? null : raw;
  const hasGoogleParam = params.has('google');

  useEffect(() => {
    if (hasGoogleParam) setParams({}, { replace: true });
  }, [hasGoogleParam, setParams]);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const { data } = await api.get('/family');
      setFamily(data);
    } catch (err) {
      // Sin sesión, MemberRoute lleva al ingreso.
      if (err.response?.status === 401) await refresh();
      setFailed(true);
    }
  }, [refresh]);

  useEffect(() => {
    load();
  }, [load]);

  // Depende de `location` y no de la clave: useUnsavedGuard deja dos entradas seguidas con la misma.
  useEffect(() => {
    if (isClosed) navigate(-1);
  }, [isClosed, location, navigate]);

  useEffect(() => {
    // Recién cuando la dirección ya cambió: antes, el efecto de arriba desharía el paso siguiente.
    if (currentKey.current === viewKey) return;
    opened.current.delete(currentKey.current);
    currentKey.current = viewKey;
  }, [viewKey]);

  const focusOn = (target) => {
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'start', behavior: 'instant' });
  };

  // Al volver de Google, el aviso queda debajo del menú: hay que llevar a la persona hasta ahí.
  const cameFromGoogle = useRef(notice !== null);
  useEffect(() => {
    if (cameFromGoogle.current) focusOn(top.current);
  }, []);

  // Al cerrar un formulario, a su tarjeta; al cambiar de sección, a su título.
  const previous = useRef({ view, path });
  useEffect(() => {
    const from = previous.current;
    previous.current = { view, path };
    if (view || (!from.view && from.path === path)) return;
    const card = !notice && from.view && document.getElementById(`persona-${from.view.id}`);
    focusOn(card || (notice ? top.current : title.current));
  }, [view, path, notice]);

  /** `replace`: ocupa el lugar del formulario que se termina de cerrar. */
  const show = (name, id, replace) => {
    const to = sectionOf(name);
    const key = Date.now();
    opened.current.add(key);
    // Primero la lista de su sección: es adonde tiene que volver Atrás.
    if (to !== path) navigate(to, { replace });
    navigate(to, { replace: replace && to === path, state: { view: { name, id, key } } });
  };
  const open = (name, id) => {
    setNotice(null);
    show(name, id, false);
  };
  const close = () => navigate(path, { replace: true });

  /** Avisa que se guardó y sigue en `next`, o vuelve a la lista. */
  const finish = (text, next) => {
    // Se fue mientras se enviaba: no hay que moverlo de donde está.
    if (currentKey.current !== (view?.key ?? null) || previous.current.path !== path) return;
    setNotice({ type: 'ok', text, path: next ? sectionOf(next.name) : path });
    if (next) show(next.name, next.id, view !== null);
    else if (view) close();
    // El botón que se tocó puede no estar más: sin llevar el foco arriba, se pierde.
    else focusOn(top.current);
  };
  /** Como `finish`, y sigue con el paso que falta para anotar al primer hijo o hija. */
  const finishStep = (text, nextFamily) => {
    const name = nextStep(nextFamily);
    finish(name ? `${text} ${NEXT_STEP[name]}` : text, name && { name });
  };

  const putMember = (member) =>
    setFamily((f) => ({
      ...f,
      members: f.members.some((m) => m.id === member.id)
        ? f.members.map((m) => (m.id === member.id ? member : m))
        : [...f.members, member],
    }));

  return (
    <>
      <Seo title={`${section.label}, Mi familia`} path={path} noindex />
      <PageBand back="/" backLabel="Volver al sitio" title="Mi familia" />
      <div className="container-app grid gap-8 py-8 sm:py-12 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <nav aria-label="Secciones de Mi familia">
          <ul className="grid grid-cols-2 gap-3 letra:grid-cols-1 lg:sticky lg:top-24 lg:grid-cols-1">
            {SECTIONS.map(({ to, end, label, Icon }) => (
              <li key={to} className="min-w-0">
                <NavLink
                  to={to}
                  end={end}
                  onClick={() => setNotice(null)}
                  className="familia-nav max-sm:flex-col max-sm:justify-center max-sm:gap-1 max-sm:text-center max-sm:text-sm letra:!flex-row letra:!justify-start letra:!text-left"
                >
                  <Icon className="h-6 w-6 letra:hidden" aria-hidden="true" />
                  <span className="max-w-full [overflow-wrap:anywhere]">{label}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="min-w-0">
          <div ref={top} id={notice ? 'aviso-familia' : undefined} tabIndex={-1} className="scroll-mt-20 !outline-none">
            {notice && <Notice type={notice.type}>{notice.text}</Notice>}
          </div>
          <h2
            ref={title}
            tabIndex={-1}
            className="mb-5 scroll-mt-24 font-serif text-2xl font-bold text-petrol-900 !outline-none sm:text-3xl"
          >
            {section.label}
          </h2>
          <FamilyUser.Provider value={userId}>
            <Suspense fallback={<div className="min-h-[60vh]" />}>
              <Outlet
                context={{ userId, family, setFamily, putMember, failed, load, view, open, close, finish, finishStep }}
              />
            </Suspense>
          </FamilyUser.Provider>
        </div>
      </div>
    </>
  );
}
