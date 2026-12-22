import { Link, useNavigate } from 'react-router';
import { m as motion } from 'framer-motion';
import { BRAND_LOGO } from '../lib/stageAssets.js';
import Seo from '../components/Seo.jsx';

export default function NotFound() {
  const navigate = useNavigate();

  return (
    <section className="public-section relative flex flex-1 items-center overflow-hidden pb-16 pt-28 sm:pb-24">
      <Seo title="Página no encontrada" description="La dirección que buscás no existe o ya no está disponible." noindex />
      <div className="container-app relative w-full">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55 }}
          className="mx-auto max-w-lg text-center"
        >
          <img
            src={BRAND_LOGO}
            alt="Batallón 11"
            className="mx-auto h-24 w-24"
          />

          <p className="mt-8 font-serif text-8xl font-extrabold leading-none text-petrol-900 sm:text-9xl">
            404
          </p>

          <h1 className="public-title mt-4 text-2xl sm:text-3xl">
            Página no encontrada
          </h1>

          <p className="public-copy mt-4">
            La dirección que buscás no existe, fue movida o ya no está disponible.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/', { state: { scrollTo: 'top' } })}
              className="public-button-primary"
            >
              Volver al inicio
            </button>
            <Link
              to="/publicaciones"
              className="public-button-outline py-3"
            >
              Ver novedades
            </Link>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
