import { m as motion } from 'framer-motion';
import { fadeUp, inView } from '../lib/motion.js';
import {
  BATTALION_MAP_EMBED_URL,
  BATTALION_MAP_OPEN_URL,
} from '../lib/siteConfig.js';

function MapPinIcon({ className }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 21s7-4.5 7-11a7 7 0 1 0-14 0c0 6.5 7 11 7 11z" />
      <circle cx="12" cy="10" r="2.5" />
    </svg>
  );
}

function ExternalLinkIcon({ className }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
      <polyline points="15 3 21 3 21 9" />
      <line x1="10" y1="14" x2="21" y2="3" />
    </svg>
  );
}

export default function VisitUsSection() {
  return (
    <section id="conocenos" className="public-band relative lg:flex lg:min-h-[36rem] lg:items-center">
      <div className="h-80 lg:absolute lg:inset-0 lg:h-full">
        {BATTALION_MAP_EMBED_URL ? (
          <iframe
            title="Ubicación del Batallón 11"
            src={BATTALION_MAP_EMBED_URL}
            className="h-full w-full border-0"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            allowFullScreen
          />
        ) : (
          <div className="public-tint flex h-full items-center justify-center px-6 text-center text-sm text-slate-700 lg:pl-[32rem]">
            El mapa no está disponible. Escribinos por WhatsApp y te pasamos la dirección.
          </div>
        )}
      </div>

      {/* El contenedor deja pasar los clics para que el mapa se pueda usar alrededor de la tarjeta. */}
      <div className="container-app pointer-events-none relative py-6 lg:py-16">
        <motion.div
          variants={fadeUp}
          initial="hidden"
          whileInView="visible"
          viewport={inView}
          className="on-petrol pointer-events-auto rounded-md bg-petrol-900 p-6 text-white sm:p-8 lg:max-w-md"
        >
          <h2 className="font-serif text-3xl font-bold leading-[1.15] sm:text-4xl">
            Vení a conocer el batallón
          </h2>
          <p className="mt-4 text-base leading-7 text-white/85">
            Si querés acercarte, escribirnos o ubicar nuestra sede, acá tenés
            la información principal para dar el primer paso.
          </p>

          <p className="mt-6 flex items-center gap-4 border-t border-white/20 pt-6">
            <MapPinIcon className="h-8 w-8 shrink-0 text-sol" />
            <span>
              <span className="block font-serif text-lg font-bold">Batallón 11 Gral. José María Paz</span>
              <span className="block text-white/80">Córdoba, Argentina</span>
            </span>
          </p>

          {BATTALION_MAP_OPEN_URL && (
            <a
              href={BATTALION_MAP_OPEN_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="public-button-sol mt-6 gap-2"
            >
              <ExternalLinkIcon className="h-4 w-4" />
              Abrir en Google Maps
            </a>
          )}
        </motion.div>
      </div>
    </section>
  );
}
