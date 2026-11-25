import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Button, IconButton } from './button';

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

interface ModalProps {
  open: boolean;
  title: string;
  on_close: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
  sheet?: boolean;
}

export function Modal({ open, title, on_close, children, footer, wide, sheet }: ModalProps) {
  const panel_ref = useRef<HTMLDivElement>(null);
  const close_ref = useRef(on_close);
  close_ref.current = on_close;
  const title_id = useId();

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const panel = panel_ref.current;
    const app_root = document.getElementById('root');
    app_root?.setAttribute('inert', '');
    const previous_overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusables = () => Array.from(panel?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []).filter((node) => node.offsetParent !== null || node === document.activeElement);
    const initial = panel?.querySelector<HTMLElement>('[data-autofocus]') ?? focusables().find((node) => node.dataset.close === undefined) ?? panel;
    initial?.focus();

    const on_key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        close_ref.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const nodes = focusables();
      if (nodes.length === 0) {
        event.preventDefault();
        return;
      }
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', on_key, true);

    return () => {
      document.removeEventListener('keydown', on_key, true);
      app_root?.removeAttribute('inert');
      document.body.style.overflow = previous_overflow;
      previous?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div
      className={`overlay${sheet ? ' overlay_sheet' : ''}`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) on_close();
      }}
    >
      <div ref={panel_ref} className={`modal${wide ? ' modal_wide' : ''}${sheet ? ' modal_sheet' : ''}`} role="dialog" aria-modal="true" aria-labelledby={title_id} tabIndex={-1}>
        <div className="modal_head">
          <h2 id={title_id} className="spacer" style={{ fontSize: 'var(--text-lg)' }}>
            {title}
          </h2>
          <IconButton icon="close" label="Close" data-close="" onClick={on_close} />
        </div>
        <div className="modal_body">{children}</div>
        {footer ? <div className="modal_foot">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}

interface ConfirmOptions {
  title: string;
  body: string;
  confirm_label: string;
  danger?: boolean;
}

type Confirm = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<Confirm | null>(null);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, set_pending] = useState<(ConfirmOptions & { resolve: (value: boolean) => void }) | null>(null);

  const confirm = useCallback<Confirm>((options) => new Promise<boolean>((resolve) => set_pending({ ...options, resolve })), []);

  const finish = (value: boolean) => {
    pending?.resolve(value);
    set_pending(null);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal
        open={pending !== null}
        title={pending?.title ?? ''}
        on_close={() => finish(false)}
        footer={
          <>
            <Button onClick={() => finish(false)}>Keep It</Button>
            <Button variant={pending?.danger ? 'danger' : 'primary'} data-autofocus="" onClick={() => finish(true)}>
              {pending?.confirm_label}
            </Button>
          </>
        }
      >
        <p>{pending?.body}</p>
      </Modal>
    </ConfirmContext.Provider>
  );
}

export function use_confirm(): Confirm {
  const confirm = useContext(ConfirmContext);
  if (!confirm) throw new Error('use_confirm needs ConfirmProvider');
  return confirm;
}
