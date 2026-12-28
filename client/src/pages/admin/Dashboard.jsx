import { Link } from 'react-router';
import { ArrowRight, CalendarDays, ClipboardCheck, FileText, Images, UsersRound } from 'lucide-react';
import { asset } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { glowColorForStage, logoForStage } from '../../lib/stageAssets.js';
import { LOCAL_STAGES, localStageBySlug } from '../../lib/stages.js';
import { ListState, StatusPill } from '../../components/admin/AdminUi.jsx';
import SheetCard from '../../components/admin/SheetCard.jsx';
import { NoStage } from '../../components/admin/StageScope.jsx';
import { useAdminList } from '../../components/admin/useAdminSection.js';

const formatDate = (d) => new Date(d).toLocaleDateString('es-AR', { day: 'numeric', month: 'long' });

function Actions({ items }) {
  return (
    <ul className="flex flex-col gap-3 sm:flex-row sm:gap-4">
      {items.map(({ to, label, help, Icon }, i) => (
        // La primera es la que más se usa: más ancha y con el título más grande.
        <li key={to} className={i === 0 ? 'sm:flex-[1.5]' : 'sm:flex-1'}>
          <Link to={to} className="panel-atajo">
            <Icon className="h-8 w-8 shrink-0" aria-hidden="true" />
            <span className="max-w-full max-sm:flex-1">
              <span className={`block font-serif font-bold ${i === 0 ? 'text-2xl' : 'text-xl'}`}>{label}</span>
              <span className="text-sm">{help}</span>
            </span>
            <ArrowRight className="panel-atajo-flecha ml-auto h-5 w-5 shrink-0 sm:ml-0 sm:mt-auto" aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Section({ title, to, linkLabel, children }) {
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 className="font-serif text-xl font-bold text-petrol-900">{title}</h2>
        <Link to={to} className="inline-flex min-h-12 shrink-0 items-center text-sm font-bold text-petrol-600 hover:underline">
          {linkLabel}
        </Link>
      </div>
      {children}
    </section>
  );
}

function Thumb({ image }) {
  const size = 'h-12 w-14 shrink-0 rounded';
  return image ? (
    <img src={asset(image)} alt="" loading="lazy" className={`${size} object-cover`} />
  ) : (
    <span className={`public-tint ${size}`} aria-hidden="true" />
  );
}

function RecentPosts({ url, params, to }) {
  const list = useAdminList(url, params);
  return (
    <Section title="Últimas publicaciones" to={to} linkLabel="Ver todas">
      <ListState {...list} emptyTitle="Sin publicaciones" emptyText="La primera que crees va a aparecer acá.">
        <ul className="public-card divide-y divide-slate-200 rounded-lg">
          {list.items?.slice(0, 4).map((p) => (
            <li key={p.id}>
              <Link to={`${to}?editar=${p.id}`} className="flex flex-wrap items-center gap-3 px-3 py-3 hover:underline">
                <Thumb image={p.imageUrl} />
                <span className="max-w-full flex-1">
                  <span className="line-clamp-2 font-bold leading-snug text-petrol-900">{p.title}</span>
                  <span className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-slate-600">
                    <StatusPill published={p.published} />
                    {formatDate(p.createdAt)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </ListState>
    </Section>
  );
}

function RecentPhotos({ url, params, to }) {
  const list = useAdminList(url, params);
  return (
    <Section title="Fotos" to={to} linkLabel="Ver todas">
      <ListState {...list} emptyTitle="Sin fotos" emptyText="Las que subas van a aparecer acá.">
        <ul className="grid grid-cols-3 gap-2">
          {list.items?.slice(0, 6).map((img) => (
            <li key={img.id}>
              <img src={asset(img.imageUrl)} alt={img.caption || ''} loading="lazy" className="aspect-square w-full rounded object-cover" />
            </li>
          ))}
        </ul>
      </ListState>
    </Section>
  );
}

function NextEvents() {
  const list = useAdminList('/events', { upcoming: true });
  return (
    <Section title="Próximos eventos" to="/admin/eventos" linkLabel="Ver agenda">
      <ListState {...list} emptyTitle="Sin eventos próximos" emptyText="La portada muestra la agenda vacía.">
        <ul className="public-card divide-y divide-slate-200 rounded-lg">
          {list.items?.slice(0, 4).map((ev) => (
            <li key={ev.id}>
              <Link to={`/admin/eventos?editar=${ev.id}`} className="flex flex-wrap items-center gap-3 px-3 py-3 hover:underline">
                <Thumb image={ev.imageUrl} />
                <span className="max-w-full flex-1">
                  <span className="line-clamp-2 font-bold leading-snug text-petrol-900">{ev.title}</span>
                  <span className="line-clamp-2 text-sm text-slate-600">
                    {formatDate(ev.date)}
                    {ev.location ? `, ${ev.location}` : ''}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </ListState>
    </Section>
  );
}

function AdminHome({ isAdmin }) {
  return (
    <div className="space-y-10 lg:space-y-12">
      <div>
        <h1 className="public-title mb-5">¿Qué querés publicar?</h1>
        <Actions
          items={[
            { to: '/admin/publicaciones?nuevo=1', label: 'Publicación', help: 'Una novedad con texto y fotos', Icon: FileText },
            { to: '/admin/galeria?nuevo=1', label: 'Foto', help: 'Para la galería del batallón', Icon: Images },
            { to: '/admin/eventos?nuevo=1', label: 'Evento', help: 'Una fecha para la agenda', Icon: CalendarDays },
          ]}
        />
      </div>

      {isAdmin && <SheetCard />}

      <section>
        <h2 className="font-serif text-xl font-bold text-petrol-900">Contenido de cada etapa</h2>
        <p className="mb-4 mt-1 text-slate-700">Cada etapa tiene sus propias publicaciones y fotos.</p>
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {LOCAL_STAGES.map((stage) => (
            <li key={stage.slug} className="public-card flex flex-wrap items-center gap-4 rounded-lg p-3">
              <img src={logoForStage(stage)} alt="" className="h-14 w-14 shrink-0 object-contain" />
              <div className="max-w-full flex-1">
                <h3 className="font-bold text-petrol-900">{stage.name}</h3>
                <p className="flex flex-wrap gap-x-4 text-sm font-bold text-petrol-600">
                  <Link to={`/admin/publicaciones-etapa?etapa=${stage.slug}`} aria-label={`Publicaciones de ${stage.name}`} className="inline-flex min-h-12 min-w-12 items-center hover:underline">
                    Publicaciones
                  </Link>
                  <Link to={`/admin/galeria-etapa?etapa=${stage.slug}`} aria-label={`Fotos de ${stage.name}`} className="inline-flex min-h-12 min-w-12 items-center hover:underline">
                    Fotos
                  </Link>
                </p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-10 lg:grid-cols-2">
        <RecentPosts url="/posts" params={{ limit: 100, drafts: 1 }} to="/admin/publicaciones" />
        <NextEvents />
      </div>
      <RecentPhotos url="/gallery" to="/admin/galeria" />
    </div>
  );
}

function CoordinatorHome({ stage }) {
  const params = { stageSlug: stage.slug };
  return (
    <div className="space-y-10 lg:space-y-12">
      <header className="flex items-center gap-5 border-b-4 pb-6 letra:flex-wrap" style={{ borderColor: glowColorForStage(stage) }}>
        <img src={logoForStage(stage)} alt="" className="h-24 w-24 shrink-0 object-contain sm:h-32 sm:w-32" />
        <div className="max-w-full">
          <h1 className="public-title">{stage.name}</h1>
          <p className="mt-1 text-lg text-slate-700">{stage.motto}</p>
        </div>
      </header>
      <div className="space-y-3 sm:space-y-4">
        <Actions
          items={[
            { to: '/admin/asistencia', label: 'Asistencia', help: 'Tomar lista los sábados', Icon: ClipboardCheck },
            { to: '/admin/chicos', label: 'Mis chicos', help: 'Contactos y salud de tu etapa', Icon: UsersRound },
          ]}
        />
        <Actions
          items={[
            { to: '/admin/publicaciones-etapa?nuevo=1', label: 'Nueva publicación', help: 'Una novedad de tu etapa', Icon: FileText },
            { to: '/admin/galeria-etapa?nuevo=1', label: 'Subir una foto', help: 'Para la galería de tu etapa', Icon: Images },
          ]}
        />
      </div>
      <div className="grid gap-10 lg:grid-cols-2">
        <RecentPosts url="/stage-posts" params={params} to="/admin/publicaciones-etapa" />
        <RecentPhotos url="/stage-gallery" params={params} to="/admin/galeria-etapa" />
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  if (['ADMIN', 'EDITOR'].includes(user?.role)) return <AdminHome isAdmin={user.role === 'ADMIN'} />;
  if (user?.role !== 'COORDINATOR') return null;
  const stage = localStageBySlug(user.stageSlug);
  return stage ? <CoordinatorHome stage={stage} /> : <NoStage />;
}
