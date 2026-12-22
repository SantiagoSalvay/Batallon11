import { useRef } from 'react';
import { m as motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import Rio from './Rio.jsx';
import { BRAND_LOGO } from '../lib/stageAssets.js';
import { fadeUp, stagger } from '../lib/motion.js';

function scrollToId(id) {
  document.getElementById(id)?.scrollIntoView({ block: 'start' });
}

export default function Hero() {
  const sectionRef = useRef(null);
  const reduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ['start start', 'end start'] });
  // La foto sobresale un 8% por arriba: bajando hasta un 7% nunca deja ver el borde.
  const y = useTransform(scrollYProgress, [0, 1], ['0%', '7%']);

  return (
    <section
      id="top"
      ref={sectionRef}
      className="on-petrol relative flex min-h-[min(100svh,90rem)] overflow-hidden bg-petrol-900 text-white"
    >
      <motion.div
        style={reduceMotion ? undefined : { y }}
        className="absolute inset-x-0 -top-[8%] bottom-0"
      >
        <img
          src="/img/batallon-960.webp"
          srcSet="/img/batallon-480.webp 480w, /img/batallon-720.webp 720w, /img/batallon-960.webp 960w"
          sizes="100vw"
          width="960"
          height="720"
          fetchpriority="high"
          alt="El batallón reunido con sus instrumentos bajo los árboles, con la bandera del Batallón 11 al fondo"
          className="foto-entra h-full w-full object-cover object-[50%_82%]"
        />
      </motion.div>
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[linear-gradient(to_bottom,rgb(4_41_59/0.75),rgb(0_58_84/0.72)_40%,rgb(0_58_84/0.92))]"
      />

      <motion.div
        variants={stagger(0.1, 0.2)}
        initial="hidden"
        animate="visible"
        className="container-app relative flex flex-col items-center justify-center pb-24 pt-20 text-center sm:pb-28"
      >
        <motion.img
          variants={fadeUp}
          src={BRAND_LOGO}
          alt=""
          width="176"
          height="176"
          className="h-[clamp(5.5rem,17svh,11rem)] w-auto"
        />
        <motion.p variants={fadeUp} className="mt-5 text-sm font-semibold leading-5 sm:text-base sm:leading-6">
          Exploradores Argentinos de Don Bosco
          <span className="block font-normal text-white/90">Córdoba, Argentina</span>
        </motion.p>
        <motion.h1
          variants={fadeUp}
          className="mt-2 whitespace-nowrap font-serif text-[clamp(2.75rem,min(14vw,14svh),7rem)] font-extrabold leading-[0.95] tracking-tight"
        >
          Batallón 11
        </motion.h1>
        <motion.p variants={fadeUp} className="mt-2 font-serif text-xl font-bold text-sol sm:text-3xl">
          General José María Paz
        </motion.p>
        <motion.p variants={fadeUp} className="mt-5 max-w-xl text-[0.95rem] leading-[1.45] sm:text-lg sm:leading-7">
          Una comunidad de chicos, jóvenes y animadores que crece entre la vida
          de grupo, el servicio, la fe y las actividades al aire libre.
        </motion.p>
        <motion.div variants={fadeUp} className="mt-6 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={() => scrollToId('quienes-somos')} className="public-button-sol">
            Conocer el batallón
          </button>
          <button type="button" onClick={() => scrollToId('etapas')} className="public-button-secondary">
            Ver etapas
          </button>
        </motion.div>
      </motion.div>

      <Rio className="fill-papel" />
    </section>
  );
}
