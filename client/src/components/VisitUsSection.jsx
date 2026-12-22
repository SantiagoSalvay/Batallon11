import { m as motion } from 'framer-motion';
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
    <section id="conocenos" className="public-band">
      <div className="split-layout">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="split-layout__left-pad py-16 sm:py-24"
        >
          <span className="public-eyebrow">Ubicación</span>
          <h2 className="public-title mt-2">Vení a conocer el batallón</h2>
          <p className="public-copy mt-5">
            Si querés acercarte, escribirnos o ubicar nuestra sede, acá tenés
            la información principal para dar el primer paso.
          </p>

          <p className="mt-8 flex items-center gap-4 text-petrol-900">
            <MapPinIcon className="h-8 w-8 shrink-0" />
            <span>
              <span className="block font-serif text-lg font-bold">Batallón 11 Gral. José María Paz</span>
              <span className="block text-slate-600">Córdoba, Argentina</span>
            </span>
          </p>

          {BATTALION_MAP_OPEN_URL && (
            <a
              href={BATTALION_MAP_OPEN_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="public-button-outline mt-6"
            >
              <ExternalLinkIcon className="h-4 w-4" />
              Abrir en Google Maps
            </a>
          )}
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.55, delay: 0.08 }}
          className="split-layout__right-pad flex items-center pb-16 lg:py-16"
        >
          <div className="w-full overflow-hidden rounded-md border border-slate-200">
            <div className="h-80 lg:h-[28rem]">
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
                <div className="flex h-full items-center justify-center px-6 text-center text-sm text-slate-500">
                  El mapa no está disponible. Escribinos por WhatsApp y te pasamos la dirección.
                </div>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
