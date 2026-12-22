import { m as motion } from 'framer-motion';
import { asset } from '../services/api.js';
import { safeText } from '../lib/safeText.js';
import EmptyState from './EmptyState.jsx';
import SectionHeader from './SectionHeader.jsx';
import { fadeUp, inView, stagger } from '../lib/motion.js';

function formatDate(d) {
  try {
    return new Date(d).toLocaleDateString('es-AR', {
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

export default function EventsSection({ events = [] }) {
  return (
    <section id="eventos" className="public-section py-16 sm:py-24">
      <div className="container-app">
        <SectionHeader
          eyebrow="Agenda"
          title="Próximas actividades"
          lead="Campamentos, encuentros, salidas y momentos importantes de la vida del batallón."
        />

        {events.length === 0 ? (
          <EmptyState
            title="Todavía no hay fechas publicadas"
            text="Cuando se confirme la próxima actividad, la vas a encontrar acá con día y lugar."
          />
        ) : (
          <motion.ul
            variants={stagger(0.07)}
            initial="hidden"
            whileInView="visible"
            viewport={inView}
            className="mt-8 divide-y divide-slate-200"
          >
            {events.map((e) => (
              <motion.li
                key={e.id}
                variants={fadeUp}
                className={`grid gap-5 py-6 sm:grid-cols-[96px_1fr] sm:items-center ${
                  e.imageUrl ? 'lg:grid-cols-[96px_140px_1fr]' : ''
                }`}
              >
                <div className="w-24 rounded-md bg-petrol-900 px-3 py-3 text-center text-white">
                  <div className="text-sm font-semibold text-white/80">
                    {new Date(e.date).toLocaleDateString('es-AR', { month: 'short' })}
                  </div>
                  <div className="mt-1 font-serif text-3xl font-bold leading-none">
                    {new Date(e.date).getDate()}
                  </div>
                </div>

                {e.imageUrl && (
                  <img
                    src={asset(e.imageUrl)}
                    alt={safeText(e.title)}
                    loading="lazy"
                    className="hidden h-24 w-32 rounded-md object-cover lg:block"
                  />
                )}

                <div>
                  <h3 className="font-serif text-xl font-bold text-petrol-900">
                    {safeText(e.title)}
                  </h3>
                  <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-700">
                    {safeText(e.description)}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm text-slate-600">
                    <span>{formatDate(e.date)}</span>
                    {e.location && <span>{safeText(e.location)}</span>}
                  </div>
                </div>
              </motion.li>
            ))}
          </motion.ul>
        )}
      </div>
    </section>
  );
}
