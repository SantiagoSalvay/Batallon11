import { NavLink } from 'react-router';
import { useAuth } from '../../context/AuthContext.jsx';

const TABS = [
  ['/admin/registrados', 'Registrados'],
  ['/admin/chicos', 'Chicos'],
  ['/admin/asistencia', 'Asistencia'],
];

/** En el celular el ADMIN llega a las tres pantallas por un solo botón, "Personas". */
export default function PeopleTabs() {
  const { user } = useAuth();
  if (user?.role !== 'ADMIN') return null;
  return (
    <nav aria-label="Personas" className="mb-6 flex gap-6 border-b border-slate-300">
      {TABS.map(([to, label]) => (
        <NavLink key={to} to={to} className="panel-pestana !min-h-12">
          {label}
        </NavLink>
      ))}
    </nav>
  );
}
