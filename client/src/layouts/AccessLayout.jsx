import { motion } from 'framer-motion';
import { BRAND_LOGO } from '../lib/stageAssets.js';
import { fadeUp, stagger } from '../lib/motion.js';
import Rio from '../components/Rio.jsx';

/** Pantalla partida de "Iniciar sesión" y "Registrarse": la foto del batallón y, al lado, el contenido. */
export default function AccessLayout({ children }) {
  return (
    <main className="public-site grid min-h-screen grid-rows-[auto_1fr] bg-white text-petrol-950 lg:grid-cols-[57fr_43fr] lg:grid-rows-1">
      {/* Las caras están en la mitad de abajo de la foto: el texto va sobre los árboles. */}
      <div className="relative h-[30svh] min-h-60 overflow-hidden bg-petrol-900 text-white lg:h-auto">
        <img
          src="/img/batallon-960.webp"
          srcSet="/img/batallon-480.webp 480w, /img/batallon-720.webp 720w, /img/batallon-960.webp 960w"
          sizes="(min-width: 1024px) 57vw, 100vw"
          alt=""
          className="foto-entra absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-petrol-950/95 via-petrol-900/60 via-45% to-transparent to-70%" />
        <motion.div
          initial="hidden"
          animate="visible"
          variants={stagger()}
          className="relative flex items-center gap-4 p-4 sm:p-6 lg:flex-col lg:items-start lg:gap-6 lg:p-12 xl:p-16"
        >
          <motion.img
            variants={fadeUp}
            src={BRAND_LOGO}
            alt=""
            width="144"
            height="144"
            className="h-20 w-20 shrink-0 rounded-full object-contain ring-2 ring-white lg:h-36 lg:w-36 lg:[@media(max-height:720px)]:h-20 lg:[@media(max-height:720px)]:w-20"
          />
          <motion.div variants={fadeUp}>
            <p className="font-serif text-2xl font-bold leading-tight lg:text-6xl">Batallón 11</p>
            <p className="font-serif text-base font-semibold text-sol lg:mt-2 lg:text-2xl">General José María Paz</p>
            <p className="text-sm font-semibold lg:mt-4 lg:text-lg">Siempre Listo</p>
          </motion.div>
        </motion.div>
        <Rio className="fill-white lg:fill-petrol-950" />
      </div>

      <div className="flex items-start justify-center px-5 py-8 sm:px-8 lg:items-center lg:py-12">
        {children}
      </div>
    </main>
  );
}
