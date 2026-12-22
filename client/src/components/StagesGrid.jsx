import { useRef } from 'react';
import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { m as motion, useScroll, useSpring } from 'framer-motion';
import { logoForStage, glowColorForStage } from '../lib/stageAssets.js';
import SectionHeader from './SectionHeader.jsx';
import { fadeUp, inView } from '../lib/motion.js';

function leadSentence(text, max = 160) {
  if (!text) return '';
  const clean = String(text).replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max).replace(/[\s,;:.]+\S*$/, '')}…`;
}

/**
 * Las etapas se recorren en orden (1 a 6, de Horneros a Soles), así que se
 * muestran como un camino y no como una grilla suelta: el riel se va dibujando
 * a medida que se baja y cada nodo lleva el número y el color de su etapa.
 */
export default function StagesGrid({ stages = [] }) {
  const trailRef = useRef(null);
  const { scrollYProgress } = useScroll({
    target: trailRef,
    offset: ['start 85%', 'end 65%'],
  });
  const trailProgress = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 30,
    restDelta: 0.001,
  });

  return (
    <section id="etapas" className="public-band py-16 sm:py-24">
      <div className="container-app">
        <SectionHeader
          eyebrow="Etapas"
          title="Un camino para cada edad"
          lead="Son seis etapas. Cada una tiene su identidad, sus actividades y su forma de acompañar el crecimiento dentro del batallón."
        />

        <div ref={trailRef} className="relative mt-8">
          {/* Riel del camino: una guía tenue y, encima, el tramo ya recorrido. */}
          <div
            aria-hidden="true"
            className="absolute bottom-14 left-[21px] top-14 w-0.5 bg-slate-200 sm:left-[31px]"
          />
          <motion.div
            aria-hidden="true"
            style={{ scaleY: trailProgress }}
            className="absolute bottom-14 left-[21px] top-14 w-0.5 origin-top bg-petrol-600 sm:left-[31px]"
          />

          <ol>
            {stages.map((stage, idx) => {
              const color = glowColorForStage(stage);

              return (
                <motion.li
                  key={stage.slug}
                  variants={fadeUp}
                  initial="hidden"
                  whileInView="visible"
                  viewport={inView}
                  className="grid grid-cols-[44px_1fr] items-stretch sm:grid-cols-[64px_1fr]"
                >
                  <div className="relative flex items-center justify-center">
                    <span
                      className="z-10 grid h-9 w-9 place-items-center rounded-full border-[3px] bg-white text-sm font-bold tabular-nums text-petrol-950"
                      style={{ borderColor: color }}
                    >
                      {idx + 1}
                    </span>
                  </div>

                  <Link
                    to={`/etapas/${stage.slug}`}
                    className="group flex items-center gap-4 rounded-md py-4 pr-2 transition-colors duration-300 hover:bg-petrol-600/10 sm:gap-7 sm:px-5"
                  >
                    <img
                      src={logoForStage(stage)}
                      alt=""
                      loading="lazy"
                      width="112"
                      height="112"
                      className="h-[72px] w-[72px] shrink-0 object-contain transition-transform duration-300 group-hover:scale-105 sm:h-28 sm:w-28"
                    />

                    <div className="min-w-0 flex-1 lg:w-72 lg:flex-none">
                      <h3 className="font-serif text-xl font-bold leading-tight text-petrol-900 sm:text-2xl">
                        {stage.name}
                      </h3>
                      {stage.motto && (
                        <p className="mt-1 text-slate-600">{stage.motto}</p>
                      )}
                    </div>

                    <p className="hidden min-w-0 flex-1 leading-7 text-slate-700 lg:block">
                      {leadSentence(stage.description)}
                    </p>

                    <ArrowRight
                      aria-hidden="true"
                      className="h-5 w-5 shrink-0 text-petrol-900 transition-transform duration-300 group-hover:translate-x-1"
                    />
                  </Link>
                </motion.li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}
