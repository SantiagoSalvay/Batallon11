import { m as motion } from 'framer-motion';
import { fadeUp, inView, stagger } from '../lib/motion.js';

/**
 * Encabezado de sección del sitio público: antetítulo, título y, a la derecha,
 * una bajada o una acción (por ejemplo "Ver todas las fotos").
 */
export default function SectionHeader({ eyebrow, title, lead, action, id }) {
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
          <motion.span variants={fadeUp} className="public-eyebrow block">
            {eyebrow}
          </motion.span>
        )}
        <motion.h2 variants={fadeUp} id={id} className="public-title mt-2">
          {title}
        </motion.h2>
      </div>

      {(action || lead) && (
        <motion.div variants={fadeUp} className={action ? 'shrink-0' : 'public-copy max-w-2xl'}>
          {action || lead}
        </motion.div>
      )}
    </motion.div>
  );
}
