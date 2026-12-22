import { motion } from 'framer-motion';
import { fadeUp } from '../lib/motion.js';
import AccessLayout from '../layouts/AccessLayout.jsx';
import BackLink from '../components/BackLink.jsx';
import Seo from '../components/Seo.jsx';

export default function Register() {
  return (
    <AccessLayout>
      <Seo title="Registrarse" noindex />
      <motion.div initial="hidden" animate="visible" variants={fadeUp} className="w-full max-w-md">
        <h1 className="font-serif text-3xl font-bold text-petrol-900">Registrarse</h1>
        <p className="mt-6 border-t-4 border-sol pt-6 font-serif text-2xl font-bold text-petrol-900">Próximamente</p>
        <p className="mt-2 leading-7 text-slate-700">
          Estamos preparando el registro. Cuando esté listo, vas a poder crear tu cuenta desde esta página.
        </p>
        <div className="mt-8">
          <BackLink to="/">Volver al sitio</BackLink>
        </div>
      </motion.div>
    </AccessLayout>
  );
}
