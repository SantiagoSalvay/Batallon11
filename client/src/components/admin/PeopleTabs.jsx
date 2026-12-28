import { NavLink } from 'react-router';
import { useAuth } from '../../context/AuthContext.jsx';

const TABS = [
  ['/admin/verificar', 'Por verificar'],
  ['/admin/registrados', 'Registrados'],
  ['/admin/chicos', 'Chicos'],
  ['/admin/asistencia', 'Asistencia'],
  ['/admin/uniformes', 'Uniformes'],
];

/** En el celular el ADMIN llega a estas pantallas por un solo botón, "Personas". */
export default function PeopleTabs() {
  const { user } = useAuth();
  if (user?.role !== 'ADMIN') return null;
  return (
    <nav aria-label="Personas" className="mb-6 flex flex-wrap gap-x-4 text-sm sm:gap-x-6 sm:text-base border-b border-slate-300">
      {TABS.map(([to, label]) => (
        <NavLink key={to} to={to} className="panel-pestana !min-h-12">
          {label}
        </NavLink>
      ))}
    </nav>
  );
}
