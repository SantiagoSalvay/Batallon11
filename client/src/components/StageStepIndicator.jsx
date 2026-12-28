import { Link } from 'react-router';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { LOCAL_STAGES } from '../lib/stages.js';

/** Ubica la etapa dentro del recorrido completo, el mismo que ordena la portada. */
export default function StageStepIndicator({ slug }) {
  const index = LOCAL_STAGES.findIndex((s) => s.slug === slug);
  if (index < 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <p className="text-sm font-semibold text-sol">
        Etapa {index + 1} de {LOCAL_STAGES.length}
      </p>
      <span aria-hidden="true" className="flex items-center gap-1.5">
        {LOCAL_STAGES.map((s, i) => (
          <span key={s.slug} className={`h-2.5 rounded-sm ${i === index ? 'w-7 bg-sol' : 'w-2.5 bg-white/50'}`} />
        ))}
      </span>
    </div>
  );
}

/** Pasar a la etapa anterior o a la siguiente, con su nombre. */
export function StageNeighbors({ slug }) {
  const index = LOCAL_STAGES.findIndex((s) => s.slug === slug);
  const previous = LOCAL_STAGES[index - 1];
  const next = LOCAL_STAGES[index + 1];

  return (
    <nav aria-label="Otras etapas" className="mt-8 flex flex-col gap-3 sm:flex-row">
      {previous && (
        <Link to={`/etapas/${previous.slug}`} className="public-button-secondary gap-2">
          <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
          Anterior: {previous.name}
        </Link>
      )}
      {next && (
        <Link to={`/etapas/${next.slug}`} className="public-button-secondary gap-2">
          Siguiente: {next.name}
          <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
        </Link>
      )}
    </nav>
  );
}
