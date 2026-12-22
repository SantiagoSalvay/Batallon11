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
      {/* En celular la foto termina antes, bajo el degradado, para que el texto quede debajo de las caras. */}
      <motion.div
        style={reduceMotion ? undefined : { y }}
        className="absolute inset-x-0 -top-[8%] bottom-24 sm:bottom-0"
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
        className="absolute inset-x-0 top-0 h-[48%] bg-[linear-gradient(to_bottom,rgb(4_41_59/0.9),rgb(4_41_59/0.62)_55%,transparent)]"
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-[24rem] bg-[linear-gradient(to_top,#003a54_6rem,rgb(0_58_84/0.88)_12rem,rgb(0_58_84/0.7)_15.5rem,transparent_22rem)] sm:bg-[linear-gradient(to_top,rgb(0_58_84/0.95)_4rem,rgb(0_58_84/0.8)_13rem,transparent)]"
      />

      <motion.div
        variants={stagger(0.1, 0.2)}
        initial="hidden"
        animate="visible"
        className="container-app relative flex flex-col justify-between gap-40 pb-20 pt-[4.5rem] sm:pb-32 sm:pt-[5.5rem]"
      >
        <div className="mx-auto grid grid-cols-[auto_auto] items-center justify-center gap-x-4 sm:gap-x-7">
          <motion.img
            variants={fadeUp}
            src={BRAND_LOGO}
            alt=""
            width="176"
            height="176"
            className="h-14 w-14 sm:row-span-3 sm:h-32 sm:w-32 lg:h-44 lg:w-44"
          />
          <motion.p variants={fadeUp} className="text-sm font-semibold leading-5 sm:text-base sm:leading-6">
            Exploradores Argentinos de Don Bosco
            <span className="block font-normal text-white/90">Córdoba, Argentina</span>
          </motion.p>
          <motion.h1
            variants={fadeUp}
            className="col-span-2 mt-3 whitespace-nowrap text-center sm:text-left font-serif text-[clamp(2.75rem,min(14vw,14svh),4.5rem)] font-extrabold leading-[0.95] tracking-tight sm:col-span-1 sm:col-start-2 sm:mt-1 sm:text-[clamp(3rem,min(10vw,14svh),8rem)]"
          >
            Batallón 11
          </motion.h1>
          <motion.p
            variants={fadeUp}
            className="col-span-2 mt-1 text-center font-serif text-xl font-bold text-sol sm:col-span-1 sm:col-start-2 sm:mt-2 sm:text-left sm:text-3xl"
          >
            General José María Paz
          </motion.p>
        </div>

        <div className="flex flex-col items-center gap-4 text-center sm:gap-6">
          <motion.p variants={fadeUp} className="max-w-2xl text-[0.95rem] leading-[1.45] sm:text-lg sm:leading-7">
            Una comunidad de chicos, jóvenes y animadores que crece entre la vida
            de grupo, el servicio, la fe y las actividades al aire libre.
          </motion.p>
          <motion.div variants={fadeUp} className="flex flex-wrap justify-center gap-3">
            <button type="button" onClick={() => scrollToId('quienes-somos')} className="public-button-sol">
              Conocer el batallón
            </button>
            <button type="button" onClick={() => scrollToId('etapas')} className="public-button-secondary">
              Ver etapas
            </button>
          </motion.div>
        </div>
      </motion.div>

      <Rio className="fill-papel" />
    </section>
  );
}
