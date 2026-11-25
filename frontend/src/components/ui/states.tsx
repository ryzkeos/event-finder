import type { ReactNode } from 'react';
import { error_message } from '../../api/client';
import { Button } from './button';
import { Icon, type IconName } from './icon';

export function Skeleton({ width, height, className }: { width?: string; height?: string; className?: string }) {
  return <span className={`skeleton${className ? ` ${className}` : ''}`} style={{ width, height }} aria-hidden="true" />;
}

export function SkeletonRows({ count = 4, height = '3.5rem' }: { count?: number; height?: string }) {
  return (
    <div className="stack" role="status" aria-label="Loading">
      {Array.from({ length: count }, (_, index) => (
        <Skeleton key={index} height={height} />
      ))}
    </div>
  );
}

interface EmptyProps {
  icon?: IconName;
  title: string;
  body?: string;
  action?: ReactNode;
}

export function EmptyState({ icon = 'info', title, body, action }: EmptyProps) {
  return (
    <div className="state_box">
      <span className="state_box_icon">
        <Icon name={icon} />
      </span>
      <h3>{title}</h3>
      {body ? <p className="muted">{body}</p> : null}
      {action}
    </div>
  );
}

export function ErrorState({ error, on_retry, title = 'Could Not Load This' }: { error: unknown; on_retry?: () => void; title?: string }) {
  return (
    <div className="state_box state_box_error" role="alert">
      <span className="state_box_icon">
        <Icon name="alert" />
      </span>
      <h3>{title}</h3>
      <p className="muted">{error_message(error)}</p>
      {on_retry ? (
        <Button icon="refresh" onClick={on_retry}>
          Try Again
        </Button>
      ) : null}
    </div>
  );
}

export function Stars({ value, label }: { value: number | null; label?: string }) {
  const rounded = Math.round(value ?? 0);
  return (
    <span className="stars" role="img" aria-label={label ?? (value === null ? 'No Ratings Yet' : `${value.toFixed(1)} out of 5`)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Icon key={n} name="star" filled={n <= rounded} />
      ))}
    </span>
  );
}

export function RatingInput({ value, on_change }: { value: number; on_change: (value: number) => void }) {
  return (
    <div className="rating_input" role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} ${n === 1 ? 'star' : 'stars'}`} className={n <= value ? 'rating_on' : ''} onClick={() => on_change(n)}>
          <Icon name="star" filled={n <= value} size="1.5rem" />
        </button>
      ))}
    </div>
  );
}

export function Pagination({ page, page_size, total, on_page }: { page: number; page_size: number; total: number; on_page: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / page_size));
  const from = total === 0 ? 0 : (page - 1) * page_size + 1;
  const to = Math.min(total, page * page_size);
  return (
    <nav className="pagination" aria-label="Pagination">
      <span>
        {from} to {to} of {total}
      </span>
      <span className="row">
        <Button small icon="chevron_left" disabled={page <= 1} onClick={() => on_page(page - 1)} aria-label="Previous Page" />
        <span>
          Page {page} of {pages}
        </span>
        <Button small icon="chevron_right" disabled={page >= pages} onClick={() => on_page(page + 1)} aria-label="Next Page" />
      </span>
    </nav>
  );
}
