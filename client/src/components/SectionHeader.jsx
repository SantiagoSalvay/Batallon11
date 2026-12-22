import { m as motion } from 'framer-motion';
import { fadeUp, inView, stagger } from '../lib/motion.js';
import BackLink from './BackLink.jsx';

/** Título de página (listados): banda petróleo con el enlace para volver. */
export function PageBand({ back, backLabel, title }) {
  return (
    <div className="on-petrol border-b-8 border-sol bg-petrol-900 pb-10 pt-24 text-white sm:pb-14 sm:pt-28">
      <motion.div variants={fadeUp} initial="hidden" animate="visible" className="container-app">
        <BackLink to={back} onDark>
          {backLabel}
        </BackLink>
        <h1 className="mt-4 break-words font-serif text-4xl font-extrabold leading-tight sm:text-6xl">
          {title}
        </h1>
      </motion.div>
    </div>
  );
}

/**
 * Encabezado de sección del sitio público: antetítulo, título y, a la derecha,
 * una bajada o una acción (por ejemplo "Ver todas las fotos").
 */
export default function SectionHeader({ eyebrow, title, lead, action, id, onDark = false }) {
  const layout = action
    ? 'flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between'
    : 'grid gap-4 lg:grid-cols-2 lg:items-end lg:gap-14';

  return (
    <motion.div
      variants={stagger(0.1)}
      initial="hidden"
      whileInView="visible"
      viewport={inView}
      className={layout}
    >
      <div className="max-w-2xl">
        {eyebrow && (
          <motion.span
            variants={fadeUp}
            className={onDark ? 'block text-sm font-semibold text-sol' : 'public-eyebrow block'}
          >
            {eyebrow}
          </motion.span>
        )}
        <motion.h2 variants={fadeUp} id={id} className={`public-title mt-2 ${onDark ? 'text-white' : ''}`}>
          {title}
        </motion.h2>
      </div>

      {(action || lead) && (
        <motion.div
          variants={fadeUp}
          className={
            action
              ? 'shrink-0'
              : `max-w-2xl ${onDark ? 'text-base leading-7 text-white/85 sm:text-lg sm:leading-8' : 'public-copy'}`
          }
        >
          {action || lead}
        </motion.div>
      )}
    </motion.div>
  );
}
