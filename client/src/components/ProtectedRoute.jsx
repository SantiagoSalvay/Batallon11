import { useEffect, useRef } from 'react';
import { Navigate, useLocation } from 'react-router';
import { useAuth } from '../context/AuthContext.jsx';
import { isStaff } from '../lib/roles.js';

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const { pathname } = useLocation();

  // Al cerrar la sesión se vuelve al sitio, no al ingreso.
  const wasIn = useRef(false);
  useEffect(() => {
    if (user) wasIn.current = true;
  }, [user]);

  if (loading) {
    return (
      <div role="status" className="min-h-screen grid place-items-center bg-ink-900 text-white/70">
        Cargando…
      </div>
    );
  }
  if (!user && !wasIn.current) return <Navigate to="/iniciar-sesion" state={{ from: pathname }} replace />;
  if (!isStaff(user)) return <Navigate to="/" replace />;
  return children;
}
