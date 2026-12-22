import { m as motion } from 'framer-motion';
import { DURATION, EASE_OUT, fadeUp, inView, stagger } from '../lib/motion.js';

const drawRule = {
  hidden: { scaleX: 0 },
  visible: { scaleX: 1, transition: { duration: DURATION.slow, ease: EASE_OUT } },
};

const VALUES = [
  {
    rule: 'bg-sol',
    title: 'Vida de grupo',
    text: 'Los chicos aprenden compartiendo actividades, juegos, campamentos y responsabilidades concretas.',
  },
  {
    rule: 'bg-rojo',
    title: 'Formación',
    text: 'Cada etapa acompaña el crecimiento personal, comunitario y cristiano con el estilo de Don Bosco.',
  },
  {
    rule: 'bg-monte',
    title: 'Servicio',
    text: 'La experiencia exploradoril se completa sirviendo a otros y participando de la comunidad.',
  },
];

export default function AboutSection() {
  return (
    <section id="quienes-somos" className="public-section py-16 sm:py-24">
      <div className="container-app">
        <motion.div
          variants={stagger(0.1)}
          initial="hidden"
          whileInView="visible"
          viewport={inView}
          className="grid gap-x-14 gap-y-6 lg:grid-cols-2"
        >
          <motion.div variants={fadeUp}>
            <span className="public-eyebrow">Quiénes somos</span>
            <h2 className="public-title mt-3 text-4xl sm:text-5xl lg:text-6xl">
              Un batallón hecho de comunidad, camino y servicio.
            </h2>
          </motion.div>

          <motion.div variants={fadeUp} className="space-y-4 lg:self-end">
            <p className="public-copy">
              El Batallón 11 General José María Paz forma parte de los
              Exploradores Argentinos de Don Bosco. Es un espacio donde niños,
              adolescentes y jóvenes encuentran pertenencia, amistad, aventura y
              una propuesta de crecimiento con valores.
            </p>
            <p className="public-copy">
              La vida del batallón se construye semana a semana: encuentros,
              juegos, celebraciones, caminatas, campamentos, proyectos y pequeños
              gestos de servicio que ayudan a crecer en grupo.
            </p>
          </motion.div>
        </motion.div>

        <motion.div
          variants={stagger(0.15)}
          initial="hidden"
          whileInView="visible"
          viewport={inView}
          className="mt-12 grid gap-10 sm:mt-16 md:grid-cols-3 md:gap-8"
        >
          {VALUES.map((item) => (
            <motion.div key={item.title} variants={stagger()}>
              <motion.div
                aria-hidden="true"
                variants={drawRule}
                className={`h-2 origin-left ${item.rule}`}
              />
              <motion.div variants={fadeUp}>
                <h3 className="mt-5 font-serif text-2xl font-bold text-petrol-900">{item.title}</h3>
                <p className="mt-2 leading-7 text-slate-700">{item.text}</p>
              </motion.div>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
