import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';

interface MarqueeProps {
  children: ReactNode;
  title?: string;
}

export function Marquee({ children, title }: MarqueeProps) {
  const box_ref = useRef<HTMLSpanElement>(null);
  const text_ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const box = box_ref.current;
    const text = text_ref.current;
    if (!box || !text) return;
    const measure = () => {
      const overflow = Math.max(0, Math.ceil(text.scrollWidth - box.clientWidth));
      box.style.setProperty('--marquee_shift', `${overflow}px`);
      box.style.setProperty('--marquee_time', `${Math.max(6, 4 + overflow / 25)}s`);
      box.dataset.overflow = overflow > 0 ? 'true' : 'false';
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    observer.observe(text);
    return () => observer.disconnect();
  }, [children]);

  return (
    <span ref={box_ref} className="marquee" title={title} style={{ '--marquee_shift': '0px' } as CSSProperties}>
      <span ref={text_ref} className="marquee_text">
        {children}
      </span>
    </span>
  );
}
