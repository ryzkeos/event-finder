import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ApiError, UNAUTHORIZED_EVENT, api } from '../api/client';
import type { User } from '../api/types';
import { use_toast } from './toast';

interface AuthApi {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  signup: (name: string, email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  update_user: (user: User) => void;
}

const AuthContext = createContext<AuthApi | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, set_user] = useState<User | null>(null);
  const [loading, set_loading] = useState(true);
  const toast = use_toast();

  useEffect(() => {
    let active = true;
    api
      .get<{ user: User }>('/auth/me')
      .then((response) => active && set_user(response.user))
      .catch((error: unknown) => {
        if (!(error instanceof ApiError) || error.status !== 401) toast.error('Could not check your sign in. Reload the page to try again.');
      })
      .finally(() => active && set_loading(false));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const on_unauthorized = () => {
      set_user((current) => {
        if (current) toast.info('Your Session Ended. Sign In Again to Continue.');
        return null;
      });
    };
    window.addEventListener(UNAUTHORIZED_EVENT, on_unauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, on_unauthorized);
  }, [toast]);

  const login = useCallback(async (email: string, password: string) => {
    const response = await api.post<{ user: User }>('/auth/login', { email, password });
    set_user(response.user);
    return response.user;
  }, []);

  const signup = useCallback(async (name: string, email: string, password: string) => {
    const response = await api.post<{ user: User }>('/auth/signup', { name, email, password });
    set_user(response.user);
    return response.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      set_user(null);
    }
  }, []);

  const update_user = useCallback((next: User) => set_user(next), []);

  const value = useMemo(() => ({ user, loading, login, signup, logout, update_user }), [user, loading, login, signup, logout, update_user]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function use_auth(): AuthApi {
  const value = useContext(AuthContext);
  if (!value) throw new Error('use_auth needs AuthProvider');
  return value;
}
