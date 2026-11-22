import { useEffect, useState } from 'react';

type ApiStatus = 'checking' | 'online' | 'offline';

export function App() {
  const [status, set_status] = useState<ApiStatus>('checking');

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/health', { signal: controller.signal })
      .then((response) => set_status(response.ok ? 'online' : 'offline'))
      .catch((error: unknown) => {
        if ((error as { name?: string }).name !== 'AbortError') set_status('offline');
      });
    return () => controller.abort();
  }, []);

  return (
    <main style={{ padding: 'var(--space-6)', maxWidth: '40rem', marginInline: 'auto' }}>
      <h1>event-finder</h1>
      <p style={{ color: 'var(--color-text-muted)' }}>find events near you and plan the route.</p>
      <p role="status">api: {status}</p>
    </main>
  );
}
