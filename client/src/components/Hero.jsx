import { m as motion } from 'framer-motion';
import { BRAND_LOGO } from '../lib/stageAssets.js';
import { fadeUp, stagger } from '../lib/motion.js';

function scrollToId(id) {
  document.getElementById(id)?.scrollIntoView({ block: 'start' });
}

export default function Hero() {
  return (
    <section id="top" className="on-petrol overflow-hidden bg-petrol-900 text-white">
      <div className="container-app grid gap-10 pt-24 lg:min-h-[min(90vh,740px)] lg:grid-cols-[1fr_1.35fr] lg:gap-12 lg:pt-28">
        <motion.div
          variants={stagger(0.08, 0.1)}
          initial="hidden"
          animate="visible"
          className="lg:self-center lg:pb-16"
        >
          <motion.div variants={fadeUp} className="flex items-center gap-4">
            <img src={BRAND_LOGO} alt="" width="80" height="80" className="h-16 w-16 sm:h-20 sm:w-20" />
            <p className="text-sm font-semibold leading-5 text-white/85">
              Exploradores Argentinos de Don Bosco
              <span className="block font-normal text-white/70">Córdoba, Argentina</span>
            </p>
          </motion.div>

          <motion.h1
            variants={fadeUp}
            className="mt-7 whitespace-nowrap font-serif text-[clamp(3.1rem,7.2vw,5.6rem)] font-extrabold leading-[0.95] tracking-tight"
          >
            Batallón 11
          </motion.h1>
          <motion.p variants={fadeUp} className="mt-3 font-serif text-xl font-bold text-sol sm:text-2xl">
            General José María Paz
          </motion.p>
          <motion.p variants={fadeUp} className="mt-5 max-w-lg text-base leading-7 text-white/85 sm:text-lg sm:leading-8">
            Una comunidad de chicos, jóvenes y animadores que crece entre la vida
            de grupo, el servicio, la fe y las actividades al aire libre.
          </motion.p>

          <motion.div variants={fadeUp} className="mt-8 flex flex-wrap gap-3">
            <button type="button" onClick={() => scrollToId('quienes-somos')} className="public-button-sol">
              Conocer el batallón
            </button>
            <button type="button" onClick={() => scrollToId('etapas')} className="public-button-secondary">
              Ver etapas
            </button>
          </motion.div>
        </motion.div>

        <div className="arco-aro mx-auto w-full max-w-[760px] self-end px-2.5 pt-2.5 sm:px-4 sm:pt-4">
          <div className="arco bg-petrol-950">
            <img
              src="/img/batallon-960.webp"
              srcSet="/img/batallon-480.webp 480w, /img/batallon-720.webp 720w, /img/batallon-960.webp 960w"
              sizes="(min-width: 1024px) 690px, 92vw"
              width="960"
              height="720"
              fetchpriority="high"
              alt="El batallón reunido con sus instrumentos bajo los árboles, con la bandera del Batallón 11 al fondo"
              className="arco-foto w-full"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
