import { m as motion } from 'framer-motion';
import { asset } from '../services/api.js';
import { safeText } from '../lib/safeText.js';
import EmptyState from './EmptyState.jsx';
import SectionHeader from './SectionHeader.jsx';
import { fadeUp, stagger } from '../lib/motion.js';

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

function EventList({ events }) {
  return (
    <motion.ul
      variants={stagger(0.07)}
      initial="hidden"
      whileInView="visible"
      // Sin porcentaje mínimo: el 20% de una lista larga no entra en la pantalla y no aparecería nunca.
      viewport={{ once: true }}
      className="divide-y divide-slate-200"
    >
      {events.map((e) => (
        <motion.li
          key={e.id}
          variants={fadeUp}
          className={`grid gap-5 py-6 sm:items-start ${
            e.imageUrl ? 'sm:grid-cols-[96px_160px_1fr]' : 'sm:grid-cols-[96px_1fr]'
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
              alt=""
              loading="lazy"
              className="aspect-[4/3] w-full rounded-md object-cover"
            />
          )}

          <div className="min-w-0">
            <h3 className="font-serif text-xl font-bold text-petrol-900">{safeText(e.title)}</h3>
            <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm text-slate-600">
              <span>{formatDate(e.date)}</span>
              {e.location && <span>{safeText(e.location)}</span>}
            </div>
            <p className="mt-2 whitespace-pre-line break-words text-sm leading-6 text-slate-700">
              {safeText(e.description)}
            </p>
          </div>
        </motion.li>
      ))}
    </motion.ul>
  );
}

/** `events` llega de la API ordenado por fecha, del más viejo al más nuevo. */
export default function EventsSection({ events = [] }) {
  // Lo de hoy sigue siendo próximo hasta que termina el día.
  const today = new Date().setHours(0, 0, 0, 0);
  const upcoming = events.filter((e) => new Date(e.date) >= today);
  const past = events.filter((e) => new Date(e.date) < today).reverse();

  return (
    <section id="eventos" className="public-section py-16 sm:py-24">
      <div className="container-app">
        <SectionHeader
          eyebrow="Agenda"
          title="Próximas actividades"
          lead="Campamentos, encuentros, salidas y momentos importantes de la vida del batallón."
        />

        {upcoming.length === 0 ? (
          <EmptyState
            title="Todavía no hay fechas publicadas"
            text="Cuando se confirme la próxima actividad, la vas a encontrar acá con día y lugar."
          />
        ) : (
          <div className="mt-8">
            <EventList events={upcoming} />
          </div>
        )}

        {past.length > 0 && (
          <details className="mt-8">
            <summary className="flex min-h-11 w-fit cursor-pointer items-center font-bold text-petrol-900 hover:underline">
              Actividades anteriores ({past.length})
            </summary>
            <EventList events={past} />
          </details>
        )}
      </div>
    </section>
  );
}
