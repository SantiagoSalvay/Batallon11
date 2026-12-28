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
      className="divide-y divide-slate-200 border-y border-slate-200"
    >
      {events.map((e) => (
        <motion.li
          key={e.id}
          variants={fadeUp}
          className={`grid grid-cols-[4.5rem_1fr] items-start letra:grid-cols-1 gap-x-4 gap-y-4 py-7 sm:gap-x-8 ${
            e.imageUrl ? 'sm:grid-cols-[6rem_16rem_1fr] lg:grid-cols-[6rem_24rem_1fr]' : 'sm:grid-cols-[6rem_1fr]'
          }`}
        >
          <div className={`text-center ${e.imageUrl ? 'row-span-2 letra:row-span-1 sm:row-span-1' : ''}`}>
            <div className="font-serif text-5xl font-extrabold leading-none text-petrol-900 sm:text-6xl">
              {new Date(e.date).getDate()}
            </div>
            <div className="mt-1 font-semibold text-slate-700">
              {new Date(e.date).toLocaleDateString('es-AR', { month: 'short' })}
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
            <h3 className="break-words font-serif text-xl font-bold text-petrol-900 sm:text-2xl">{safeText(e.title)}</h3>
            <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm font-semibold text-slate-700">
              <span>{formatDate(e.date)}</span>
              {e.location && <span>{safeText(e.location)}</span>}
            </div>
            <p className="mt-2 max-w-2xl whitespace-pre-line break-words text-sm leading-6 text-slate-700">
              {safeText(e.description)}
            </p>
          </div>
        </motion.li>
      ))}
    </motion.ul>
  );
}

/** `events` llega de la API ordenado por fecha, del más viejo al más nuevo; es null mientras carga. */
export default function EventsSection({ events, failed = false }) {
  // Lo de hoy sigue siendo próximo hasta que termina el día.
  const today = new Date().setHours(0, 0, 0, 0);
  const upcoming = (events ?? []).filter((e) => new Date(e.date) >= today);
  const past = (events ?? []).filter((e) => new Date(e.date) < today).reverse();

  return (
    <section id="eventos" className="public-section py-16 sm:py-24">
      <div className="container-app">
        <SectionHeader
          eyebrow="Agenda"
          title="Próximas actividades"
          lead="Campamentos, encuentros, salidas y momentos importantes de la vida del batallón."
        />

        {failed ? (
          <p role="alert" className="panel-aviso panel-aviso-error mt-8">
            No se pudieron cargar las actividades. Revisá la conexión a internet y volvé a entrar en un rato.
          </p>
        ) : !events ? (
          <p role="status" className="mt-8 text-slate-700">Cargando…</p>
        ) : upcoming.length === 0 ? (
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
            <summary className="flex min-h-12 w-fit cursor-pointer items-center font-bold text-petrol-900 underline underline-offset-4">
              Ver actividades anteriores ({past.length})
            </summary>
            <EventList events={past} />
          </details>
        )}
      </div>
    </section>
  );
}
