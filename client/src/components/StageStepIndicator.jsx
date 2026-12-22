import { Link } from 'react-router';
import { m as motion } from 'framer-motion';
import { LOCAL_STAGES } from '../lib/stages.js';
import { EASE_OUT } from '../lib/motion.js';

/**
 * Ubica la etapa dentro del recorrido completo.
 *
 * Es la misma idea de camino que ordena la portada: acá sirve para saber en
 * qué punto del recorrido está esta etapa y poder saltar a las otras.
 */
export default function StageStepIndicator({ slug }) {
  const index = LOCAL_STAGES.findIndex((s) => s.slug === slug);
  if (index < 0) return null;

  const total = LOCAL_STAGES.length;

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <p className="text-sm font-semibold text-sol">
        Etapa {index + 1} de {total}
      </p>

      <ol className="flex items-center gap-1.5">
        {LOCAL_STAGES.map((s, i) => {
          const isCurrent = i === index;
          return (
            <li key={s.slug}>
              <Link
                to={`/etapas/${s.slug}`}
                aria-label={`Etapa ${i + 1}: ${s.name}`}
                aria-current={isCurrent ? 'step' : undefined}
                className="block rounded-sm py-2"
              >
                <motion.span
                  initial={{ scale: 0.6, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.3 + i * 0.05, duration: 0.35, ease: EASE_OUT }}
                  className={`block h-2.5 rounded-sm transition-colors duration-300 ${
                    isCurrent ? 'w-7 bg-sol' : 'w-2.5 bg-white/50 hover:bg-white'
                  }`}
                />
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
