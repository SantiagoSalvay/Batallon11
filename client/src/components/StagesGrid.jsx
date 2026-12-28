import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { m as motion } from 'framer-motion';
import { logoForStage, glowColorForStage } from '../lib/stageAssets.js';
import SectionHeader from './SectionHeader.jsx';
import { fadeUp, inViewSoft, stagger } from '../lib/motion.js';

function leadSentence(text, max = 160) {
  if (!text) return '';
  const clean = String(text).replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max).replace(/[\s,;:.]+\S*$/, '')}…`;
}

/**
 * Las etapas se recorren en orden de edad (1 a 6, de Horneros a Soles), así que
 * se muestran como una lista numerada.
 */
export default function StagesGrid({ stages = [] }) {
  return (
    <section id="etapas" className="on-petrol bg-petrol-900 py-16 text-white sm:py-24">
      <div className="container-app">
        <SectionHeader
          onDark
          eyebrow="Etapas"
          title="Un camino para cada edad"
          lead="Son seis etapas. Cada una tiene su identidad, sus actividades y su forma de acompañar el crecimiento dentro del batallón."
        />

        <motion.ol
          variants={stagger(0.08)}
          initial="hidden"
          whileInView="visible"
          viewport={inViewSoft}
          className="mt-10 grid gap-x-6 gap-y-6 sm:gap-y-10 sm:grid-cols-2 lg:grid-cols-3"
        >
          {stages.map((stage, idx) => (
            <motion.li key={stage.slug} variants={fadeUp}>
              <Link
                to={`/etapas/${stage.slug}`}
                className="group relative grid h-full grid-cols-[6.5rem_1fr] items-center gap-y-0 letra:grid-cols-1 letra:gap-y-3 gap-x-4 pb-5 sm:flex sm:flex-col sm:items-stretch sm:pb-6"
              >
                {/* bg-[#fff]: los logos necesitan fondo blanco también en modo oscuro. */}
                <div className="grid h-[6.5rem] place-items-center rounded-md bg-[#fff] sm:h-52">
                  <img
                    src={logoForStage(stage)}
                    alt=""
                    loading="lazy"
                    width="160"
                    height="160"
                    className="h-20 w-20 object-contain transition-transform duration-300 group-hover:-translate-y-2 group-focus-visible:-translate-y-2 sm:h-40 sm:w-40"
                  />
                </div>

                <div className="flex items-baseline gap-3 sm:mt-5 sm:gap-4">
                  <span className="font-serif text-3xl font-extrabold tabular-nums text-sol sm:text-4xl">
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-serif text-xl font-bold leading-tight sm:text-2xl">{stage.name}</h3>
                    {stage.motto && <p className="mt-1 font-semibold text-white/85">{stage.motto}</p>}
                  </div>
                </div>

                <p className="mt-3 hidden leading-7 text-white/85 sm:block">{leadSentence(stage.description)}</p>

                <div className="col-start-2 letra:col-start-1 mt-auto flex items-center gap-2 pt-2 text-sm font-bold text-sol sm:pt-4">
                  Conocer la etapa
                  <ArrowRight
                    aria-hidden="true"
                    className="h-5 w-5 shrink-0 transition-transform duration-300 group-hover:translate-x-2 group-focus-visible:translate-x-2"
                  />
                </div>

                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 hidden h-1.5 origin-left sm:block scale-x-[0.15] transition-transform duration-500 group-hover:scale-x-100 group-focus-visible:scale-x-100"
                  style={{ backgroundColor: glowColorForStage(stage) }}
                />
              </Link>
            </motion.li>
          ))}
        </motion.ol>
      </div>
    </section>
  );
}
