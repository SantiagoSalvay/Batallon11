import { Navigate, useLocation } from 'react-router';
import { useAuth } from '../context/AuthContext.jsx';
import { isStaff } from '../lib/roles.js';

/** Solo familias: el equipo va a su panel y quien no inició sesión, a iniciarla. */
export default function MemberRoute({ children }) {
  const { user, loading } = useAuth();
  const { search } = useLocation();

  if (loading) return <div className="min-h-screen" role="status"><span className="sr-only">Cargando…</span></div>;
  if (!user) return <Navigate to={`/iniciar-sesion${search}`} replace />;
  if (isStaff(user)) return <Navigate to="/admin" replace />;
  return children;
}
