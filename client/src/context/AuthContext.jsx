import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, markSession } from '../services/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadMe = useCallback(async () => {
    try {
      await api.get('/auth/prepare').catch(() => {});
      const { data } = await api.get('/auth/me');
      // Al volver de Google la sesión ya existe, pero la marca todavía no.
      markSession(true);
      setUser(data.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMe();
  }, [loadMe]);

  const login = async (email, password, totpCode, turnstileToken) => {
    // Garantiza que la cookie CSRF exista antes de un POST que la exige.
    await api.get('/auth/prepare').catch(() => {});
    const { data } = await api.post('/auth/login', {
      email,
      password,
      totpCode,
      turnstileToken,
    });
    markSession(true);
    setUser(data.user);
    return data.user;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      /* ignorar */
    }
    markSession(false);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refresh: loadMe }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth fuera de AuthProvider');
  return ctx;
}
