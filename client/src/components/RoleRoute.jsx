import { Navigate } from 'react-router';
import { useAuth } from '../context/AuthContext.jsx';
import { panelHome } from '../lib/roles.js';

export default function RoleRoute({ allow, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/" replace />;
  if (!allow.includes(user.role)) {
    return <Navigate to={panelHome(user)} replace />;
  }
  return children;
}
