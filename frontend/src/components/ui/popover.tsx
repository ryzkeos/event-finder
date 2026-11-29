import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

interface PopoverProps {
  open: boolean;
  anchor: HTMLElement | null;
  on_close: () => void;
  label: string;
  children: ReactNode;
}

const SHEET_QUERY = '(max-width: 40rem)';

export function Popover({ open, anchor, on_close, label, children }: PopoverProps) {
  const panel = useRef<HTMLDivElement>(null);
  const close_ref = useRef(on_close);
  close_ref.current = on_close;
  const [style, set_style] = useState<CSSProperties>({ visibility: 'hidden' });
  const [sheet, set_sheet] = useState(false);

  useLayoutEffect(() => {
    if (!open || !anchor) return;
    const place = () => {
      const small = window.matchMedia(SHEET_QUERY).matches;
      set_sheet(small);
      const node = panel.current;
      if (small || !node) {
        set_style({});
        return;
      }
      const rect = anchor.getBoundingClientRect();
      const height = node.offsetHeight;
      const width = node.offsetWidth;
      const below = window.innerHeight - rect.bottom;
      const flip = below < height + 8 && rect.top > below;
      const wanted = flip ? rect.top - height - 6 : rect.bottom + 6;
      const top = Math.max(8, Math.min(wanted, window.innerHeight - height - 8));
      const left = Math.min(Math.max(8, rect.left), Math.max(8, window.innerWidth - width - 8));
      set_style({ top, left });
    };
    place();
    const observer = new ResizeObserver(place);
    if (panel.current) observer.observe(panel.current);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open, anchor]);

  useEffect(() => {
    if (!open || !anchor) return;
    const node = panel.current;
    const frame = window.requestAnimationFrame(() => {
      const target = node?.querySelector<HTMLElement>('[data-autofocus]') ?? node;
      target?.focus();
    });

    const on_key = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      close_ref.current();
    };
    const on_pointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (node?.contains(target) || anchor.contains(target)) return;
      close_ref.current();
    };
    window.addEventListener('keydown', on_key, true);
    document.addEventListener('pointerdown', on_pointer, true);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('keydown', on_key, true);
      document.removeEventListener('pointerdown', on_pointer, true);
      const active = document.activeElement;
      if (!active || active === document.body || node?.contains(active)) anchor.focus();
    };
  }, [open, anchor]);

  if (!open || !anchor) return null;
  return createPortal(
    <>
      {sheet ? <div className="popover_backdrop" aria-hidden="true" /> : null}
      <div ref={panel} className={`popover${sheet ? ' popover_sheet' : ''}`} style={style} role="dialog" aria-label={label} tabIndex={-1}>
        {children}
      </div>
    </>,
    document.body,
  );
}
