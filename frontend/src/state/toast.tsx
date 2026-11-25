import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { Button, IconButton } from '../components/ui/button';
import { Icon } from '../components/ui/icon';

type ToastKind = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
  action?: { label: string; run: () => void };
}

interface ToastApi {
  success: (message: string) => void;
  error: (message: string, action?: ToastItem['action']) => void;
  info: (message: string) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

const ICONS = { success: 'check', error: 'alert', info: 'info' } as const;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, set_items] = useState<ToastItem[]>([]);
  const next_id = useRef(1);

  const dismiss = useCallback((id: number) => set_items((current) => current.filter((item) => item.id !== id)), []);

  const push = useCallback(
    (kind: ToastKind, message: string, action?: ToastItem['action']) => {
      const id = next_id.current++;
      set_items((current) => [...current.slice(-3), { id, kind, message, action }]);
      window.setTimeout(() => dismiss(id), kind === 'error' ? 7000 : 4000);
    },
    [dismiss],
  );

  const api = useMemo<ToastApi>(
    () => ({
      success: (message) => push('success', message),
      error: (message, action) => push('error', message, action),
      info: (message) => push('info', message),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toast_region" aria-live="polite">
        {items.map((item) => (
          <div key={item.id} className={`toast toast_${item.kind}`} role={item.kind === 'error' ? 'alert' : 'status'}>
            <Icon name={ICONS[item.kind]} />
            <span className="spacer">{item.message}</span>
            {item.action ? (
              <Button
                small
                onClick={() => {
                  item.action?.run();
                  dismiss(item.id);
                }}
              >
                {item.action.label}
              </Button>
            ) : null}
            <IconButton icon="close" label="Dismiss Message" onClick={() => dismiss(item.id)} />
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function use_toast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error('use_toast needs ToastProvider');
  return api;
}
