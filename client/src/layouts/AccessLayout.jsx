import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useMatch } from 'react-router';
import {
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
} from 'framer-motion';
import { BRAND_LOGO } from '../lib/stageAssets.js';
import { useAccessCallback } from '../lib/useAccessCallback.js';
import { DURATION, EASE_IN_OUT, fadeUp, stagger } from '../lib/motion.js';
import Rio from '../components/Rio.jsx';
import Login from '../pages/Login.jsx';
import Register from '../pages/Register.jsx';

// Para cambiar la foto: subí base-480.webp, base-720.webp y base-960.webp a public/img y ajustá el encuadre.
// Va más alta que el panel para que las caras queden por debajo del texto; el 65% la acomoda en tablet.
const FOTO = { base: '/img/batallon', encuadre: { height: '112%', objectPosition: '50% 65%' } };

const DESKTOP = '(min-width: 1024px)';

function useIsDesktop() {
  const [matches, setMatches] = useState(() => window.matchMedia(DESKTOP).matches);
  useEffect(() => {
    const query = window.matchMedia(DESKTOP);
    const onChange = () => setMatches(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  return matches;
}

/** Pantalla partida de "Iniciar sesión" y "Registrarse": no se desmonta al pasar de una a la otra. */
export default function AccessLayout() {
  const isRegister = useMatch('/registro') !== null;
  const isDesktop = useIsDesktop();
  const reducedMotion = useReducedMotion();
  const formRef = useRef(null);

  // Se pide acá y no en cada formulario: durante el cruce sigue siendo el mismo.
  const { callback, renew } = useAccessCallback();
  useEffect(() => {
    // Si falla, el formulario lo vuelve a pedir al enviar.
    if (!callback) renew().catch(() => {});
  }, [callback, renew]);

  // Todo el cruce sale de un solo valor (0 = ingreso, 1 = registro): se puede dar vuelta en cualquier punto.
  const side = useMotionValue(isRegister ? 1 : 0);
  const [shownRegister, setShownRegister] = useState(isRegister);
  const [arrival, setArrival] = useState(null);

  // El formulario se cambia a mitad de camino, cuando la foto lo tapa.
  useMotionValueEvent(side, 'change', (v) => setShownRegister(v > 0.5));

  useLayoutEffect(() => {
    const target = isRegister ? 1 : 0;
    if (side.get() === target) return undefined;
    if (reducedMotion) {
      side.set(target);
      setArrival({});
      return undefined;
    }
    const controls = animate(side, target, {
      duration: isDesktop ? DURATION.cross : DURATION.fast,
      ease: EASE_IN_OUT,
      onComplete: () => setArrival({}),
    });
    return () => controls.stop();
    // Cambiar el ancho de la ventana no tiene que cortar un cruce en curso.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRegister]);

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [shownRegister]);

  useEffect(() => {
    // Si ya está usando el formulario nuevo, no se le saca el foco.
    if (!arrival || formRef.current.contains(document.activeElement)) return;
    formRef.current.querySelector('h1').focus({ preventScroll: true });
  }, [arrival]);

  // Los formularios miden distinto: sin la barra siempre presente, las mitades saltarían al cambiar.
  useLayoutEffect(() => {
    const { style } = document.documentElement;
    style.overflowY = 'scroll';
    return () => {
      style.overflowY = '';
    };
  }, []);

  const panelX = useTransform(side, (v) => `${v * 100}%`);
  const formX = useTransform(side, (v) => `${v * -100}%`);
  const rotateY = useTransform(side, (v) => Math.sin(v * Math.PI) * 32);
  const scale = useTransform(side, (v) => 1 - Math.sin(v * Math.PI) * 0.12);
  const formOpacity = useTransform(side, (v) => Math.min(1, Math.abs(1 - 2 * v) * 2));

  return (
    <main className="public-site grid min-h-screen grid-rows-[auto_1fr] overflow-clip bg-white text-petrol-950 lg:grid-cols-2 lg:grid-rows-1">
      <motion.div
        style={isDesktop ? { x: panelX, rotateY, scale, transformPerspective: 1600 } : { x: 0, rotateY: 0, scale: 1 }}
        className="relative z-10 h-[34svh] min-h-64 overflow-hidden bg-petrol-900 text-white lg:sticky lg:top-0 lg:h-screen"
      >
        <img
          src={`${FOTO.base}-960.webp`}
          srcSet={[480, 720, 960].map((w) => `${FOTO.base}-${w}.webp ${w}w`).join(', ')}
          sizes="(min-width: 1024px) 80vw, 100vw"
          alt=""
          style={FOTO.encuadre}
          className="foto-entra absolute inset-x-0 top-0 w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-petrol-950/80 via-petrol-950/75 via-65% to-transparent to-90% lg:via-55% lg:to-75%" />
        <motion.div
          initial="hidden"
          animate="visible"
          variants={stagger()}
          className="absolute inset-0 flex items-center gap-4 px-5 sm:px-8 lg:gap-6 lg:px-10 xl:px-16"
        >
          <motion.img
            variants={fadeUp}
            src={BRAND_LOGO}
            alt=""
            width="144"
            height="144"
            className="h-[min(4rem,20vw)] w-[min(4rem,20vw)] shrink-0 rounded-full object-contain ring-2 ring-white lg:h-28 lg:w-28 2xl:h-36 2xl:w-36"
          />
          <motion.div variants={fadeUp} className="min-w-0">
            <p className="font-serif text-2xl font-bold leading-tight lg:text-4xl xl:text-5xl 2xl:text-6xl">
              Batallón 11
            </p>
            <p className="font-serif text-base font-semibold text-sol lg:text-xl xl:text-2xl">General José María Paz</p>
            <p className="font-serif text-base font-semibold lg:mt-1 lg:text-xl">Siempre Listo</p>
          </motion.div>
        </motion.div>
        <Rio className="fill-white lg:fill-petrol-950" />
      </motion.div>

      <motion.div
        ref={formRef}
        inert={shownRegister === isRegister ? undefined : ''}
        style={{ x: isDesktop ? formX : 0, opacity: formOpacity }}
        className="flex items-start justify-center px-5 py-8 sm:px-8 lg:items-center lg:py-12"
      >
        {shownRegister ? <Register /> : <Login />}
      </motion.div>
    </main>
  );
}
