import { m as motion } from 'framer-motion';
import Rio from './Rio.jsx';
import { EASE_OUT, fadeUp, inView, stagger } from '../lib/motion.js';

const LEADERS = [
  {
    name: 'Germán Girón',
    role: 'Jefe de Batallón',
    phone: '5493513501850',
  },
  {
    name: 'Facundo Zamora',
    role: 'Jefe de Batallón',
    phone: '5493518001065',
  },
];

const WHATSAPP_MESSAGE = 'Hola, tengo una consulta sobre el Batallón 11.';

function buildWhatsAppUrl(phone) {
  const digits = phone.replace(/\D/g, '');
  const text = encodeURIComponent(WHATSAPP_MESSAGE);
  return `https://wa.me/${digits}?text=${text}`;
}

function WhatsAppIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M20.52 3.48A11.94 11.94 0 0012.04 0C5.5 0 .2 5.3.2 11.84c0 2.09.55 4.13 1.6 5.93L.05 24l6.4-1.68a11.82 11.82 0 005.6 1.43h.01c6.54 0 11.84-5.3 11.84-11.84 0-3.17-1.23-6.14-3.38-8.43zm-8.48 18.2h-.01a9.81 9.81 0 01-5-1.37l-.36-.21-3.8 1 .99-3.7-.23-.38a9.83 9.83 0 1118.16-5.27c0 5.43-4.42 9.86-9.86 9.86zm5.41-7.39c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.34.22-.64.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.34.45-.5.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51l-.57-.01c-.2 0-.52.07-.79.37-.27.3-1.03 1.01-1.03 2.47s1.05 2.86 1.2 3.06c.15.2 2.07 3.16 5.02 4.43.7.3 1.25.48 1.68.62.71.23 1.35.2 1.86.12.57-.08 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.34z" />
    </svg>
  );
}

function LeaderWhatsAppButton({ leader }) {
  return (
    <a
      href={buildWhatsAppUrl(leader.phone)}
      target="_blank"
      rel="noopener noreferrer"
      className="flex h-full items-center gap-3 rounded-md border border-white/40 bg-petrol-900 p-[min(1rem,5vw)] letra:flex-col letra:items-start transition-colors hover:border-sol hover:bg-petrol-950"
    >
      <WhatsAppIcon className="h-7 w-7 shrink-0 text-sol" />
      <span>
        <span className="block font-serif text-lg font-bold">{leader.name}</span>
        <span className="block text-sm text-white/90">{leader.role}</span>
        <span className="mt-1 block text-sm font-bold underline underline-offset-4">Escribir por WhatsApp</span>
      </span>
    </a>
  );
}

export default function ContactSection() {
  return (
    <section
      id="contacto"
      className="on-petrol relative overflow-hidden bg-petrol-900 text-white lg:flex lg:min-h-[40rem] lg:items-center xl:min-h-[46rem]"
    >
      {/* En escritorio la foto es más ancha que la sección: así los jefes quedan a la derecha del texto. */}
      <div className="relative overflow-hidden lg:absolute lg:inset-y-0 lg:left-0 lg:w-[130%]">
        <motion.img
          initial={{ scale: 1.06 }}
          whileInView={{ scale: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 1.6, ease: EASE_OUT }}
          src="/img/jefes-1080.webp"
          srcSet="/img/jefes-540.webp 540w, /img/jefes-1080.webp 1080w"
          sizes="(min-width: 1024px) 130vw, (min-width: 640px) 100vw, 150vw"
          width="1080"
          height="545"
          loading="lazy"
          alt="Facundo Zamora y Germán Girón, jefes de batallón, de uniforme"
          className="aspect-[4/3] w-full origin-top object-cover object-[52%_top] sm:aspect-[2/1] lg:aspect-auto lg:h-full"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 -bottom-px h-1/3 bg-gradient-to-t from-petrol-900 to-transparent lg:hidden"
        />
      </div>
      <div
        aria-hidden="true"
        className="absolute inset-0 hidden bg-[linear-gradient(to_right,#003a54_28%,rgb(0_58_84/0.85)_43%,transparent_56%)] lg:block"
      />

      <div className="container-app relative pb-28 pt-4 sm:pb-36 lg:pt-20">
        <motion.div
          variants={stagger()}
          initial="hidden"
          whileInView="visible"
          viewport={inView}
          className="lg:max-w-[25rem] xl:max-w-[30rem]"
        >
          <motion.h2 variants={fadeUp} className="font-serif text-3xl font-bold leading-[1.15] sm:text-[2.6rem]">
            Hablemos con alguien del batallón
          </motion.h2>
          <motion.p variants={fadeUp} className="mt-5 max-w-xl text-base leading-7 text-white/90 sm:text-lg sm:leading-8">
            Para consultas sobre actividades, inscripciones o acercarte por
            primera vez, podés escribir directamente por WhatsApp a los jefes.
          </motion.p>
          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {LEADERS.map((leader) => (
              <motion.div key={leader.name} variants={fadeUp}>
                <LeaderWhatsAppButton leader={leader} />
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>

      <Rio className="fill-petrol-950" />
    </section>
  );
}
