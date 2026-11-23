import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from '../api/client';
import { use_auth } from './auth';

interface UnreadApi {
  count: number;
  refresh: () => void;
}

const UnreadContext = createContext<UnreadApi | null>(null);
const POLL_MS = 60_000;

export function UnreadProvider({ children }: { children: ReactNode }) {
  const { user } = use_auth();
  const [count, set_count] = useState(0);
  const [tick, set_tick] = useState(0);
  const refresh = useCallback(() => set_tick((value) => value + 1), []);

  useEffect(() => {
    if (!user) {
      set_count(0);
      return;
    }
    let active = true;
    const load = () =>
      api
        .get<{ unread_count: number }>('/me/notifications')
        .then((response) => active && set_count(response.unread_count))
        .catch(() => undefined);
    load();
    const timer = window.setInterval(load, POLL_MS);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [user, tick]);

  const value = useMemo(() => ({ count, refresh }), [count, refresh]);
  return <UnreadContext.Provider value={value}>{children}</UnreadContext.Provider>;
}

export function use_unread(): UnreadApi {
  const value = useContext(UnreadContext);
  if (!value) throw new Error('use_unread needs UnreadProvider');
  return value;
}
