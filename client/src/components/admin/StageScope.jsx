import { Link, NavLink, useSearchParams } from 'react-router';
import { useAuth } from '../../context/AuthContext.jsx';
import { glowColorForStage, logoForStage } from '../../lib/stageAssets.js';
import { LOCAL_STAGES, localStageBySlug } from '../../lib/stages.js';

/** Etapa de la pantalla: la propia para coordinadores, la de ?etapa= para el resto. */
export function useStageScope() {
  const { user } = useAuth();
  const [search] = useSearchParams();
  const isCoordinator = user?.role === 'COORDINATOR';
  const stage = isCoordinator
    ? localStageBySlug(user.stageSlug)
    : localStageBySlug(search.get('etapa')) ?? LOCAL_STAGES[0];
  return { stage, isCoordinator };
}

export function NoStage() {
  return (
    <div className="panel-vacio">
      <p className="font-serif text-xl font-bold text-petrol-900">Tu usuario no tiene una etapa asignada</p>
      <p className="mt-1 text-slate-700">Pedile al administrador del sitio que te asigne la tuya.</p>
    </div>
  );
}

/** Elegir etapa y pasar de sus publicaciones a sus fotos. Un coordinador no lo necesita. */
export default function StagePicker({ stage }) {
  return (
    <div className="mb-6">
      <nav aria-label="Etapa" className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {LOCAL_STAGES.map((s) => (
          <Link
            key={s.slug}
            to={`?etapa=${s.slug}`}
            aria-current={s.slug === stage.slug ? 'true' : undefined}
            className="panel-etapa"
            style={{ borderTopColor: glowColorForStage(s) }}
          >
            <img src={logoForStage(s)} alt="" className="h-10 w-10 object-contain" />
            {s.name}
          </Link>
        ))}
      </nav>
      <nav aria-label="Contenido de la etapa" className="mt-5 flex gap-6 border-b border-slate-300">
        <NavLink to={`/admin/publicaciones-etapa?etapa=${stage.slug}`} className="panel-pestana px-1">
          Publicaciones
        </NavLink>
        <NavLink to={`/admin/galeria-etapa?etapa=${stage.slug}`} className="panel-pestana px-1">
          Fotos
        </NavLink>
      </nav>
    </div>
  );
}
