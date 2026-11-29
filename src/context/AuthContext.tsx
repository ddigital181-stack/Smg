import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from '../lib/api';
import type { Dashboard, User } from '../lib/types';

type Credentials = { phone: string; password: string };

type RegisterPayload = {
  fullName: string;
  phone: string;
  password: string;
  confirmPassword: string;
  referralCode?: string;
  country?: string;
};

type AuthState = {
  user: User | null;
  dashboard: Dashboard | null;
  loading: boolean;
  refresh: () => Promise<void>;
  login: (credentials: Credentials) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const data = await api.get<{ user: User; dashboard: Dashboard }>('/api/auth/me');
      setUser(data.user);
      setDashboard(data.dashboard);
    } catch {
      setUser(null);
      setDashboard(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const login = useCallback(
    async (credentials: Credentials) => {
      await api.post('/api/auth/login', credentials);
      await refresh();
    },
    [refresh],
  );

  const register = useCallback(
    async (payload: RegisterPayload) => {
      await api.post('/api/auth/register', payload);
      await refresh();
    },
    [refresh],
  );

  const logout = useCallback(async () => {
    try {
      await api.post('/api/auth/logout');
    } finally {
      setUser(null);
      setDashboard(null);
    }
  }, []);

  const value = useMemo(
    () => ({ user, dashboard, loading, refresh, login, register, logout }),
    [user, dashboard, loading, refresh, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth doit être utilisé dans AuthProvider');
  return context;
}
