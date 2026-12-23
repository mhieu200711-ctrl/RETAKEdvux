import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api.js';

const AuthContext = createContext(null);

const EMPTY = { user: null, character: null, unread_notifications: 0 };

export function AuthProvider({ children }) {
  const [state, setState] = useState({ ...EMPTY, loading: true });

  const refresh = useCallback(async () => {
    try {
      const data = await api.get('/auth/me');
      setState({ ...EMPTY, ...data, loading: false });
      return data;
    } catch {
      setState({ ...EMPTY, loading: false });
      return null;
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const adopt = useCallback((data) => {
    setState({ ...EMPTY, ...data, loading: false });
  }, []);

  const login = useCallback(
    async (email, password) => {
      const data = await api.post('/auth/login', { email, password });
      adopt(data);
      return data;
    },
    [adopt]
  );

  const register = useCallback(
    async (payload) => {
      const data = await api.post('/auth/register', payload);
      adopt(data);
      return data;
    },
    [adopt]
  );

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setState({ ...EMPTY, loading: false });
    }
  }, []);

  const value = useMemo(
    () => ({ ...state, refresh, login, register, logout, adopt }),
    [state, refresh, login, register, logout, adopt]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}

export const ADMIN_ROLES = ['admin', 'film_manager', 'mission_manager', 'account_manager', 'data_manager'];
export const isAdmin = (user) => !!user && ADMIN_ROLES.includes(user.role);
