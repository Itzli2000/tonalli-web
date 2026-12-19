import { useEffect, useState } from 'react';
import { fetchHealth, type HealthResponse } from '../api/health';

type State = { kind: 'loading' } | { kind: 'ok'; health: HealthResponse } | { kind: 'unavailable' };

const apiUrl = import.meta.env.VITE_API_URL ?? '';

function message(state: State): string {
  if (state.kind === 'loading') return 'Comprobando la API…';
  if (state.kind === 'unavailable') return 'API no disponible';
  return state.health.db === 'up' ? 'API: en línea · Base de datos: en línea' : 'Base de datos: caída';
}

/** Shows whether the API and its database answer. */
export function HealthStatus() {
  const [state, setState] = useState<State>({ kind: 'loading' });

  useEffect(() => {
    let active = true;
    fetchHealth(apiUrl)
      .then((health) => active && setState({ kind: 'ok', health }))
      .catch(() => active && setState({ kind: 'unavailable' }));
    return () => {
      active = false;
    };
  }, []);

  const healthy = state.kind === 'ok' && state.health.db === 'up';
  return (
    <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
      <span
        aria-hidden="true"
        className={`size-2 rounded-full ${healthy ? 'bg-primary' : state.kind === 'loading' ? 'bg-muted-foreground' : 'bg-accent'}`}
      />
      {message(state)}
    </p>
  );
}
