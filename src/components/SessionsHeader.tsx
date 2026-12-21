import { useState } from 'react';
import { Link } from 'react-router';
import { CircleAlertIcon } from 'lucide-react';
import { ApiCallError } from '@/api/http';
import { syncHevy } from '@/api/sync';
import type { Training } from '@/api/training';
import type { WorkoutPage } from '@/api/workouts';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { CardAction, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Spinner } from '@/components/ui/spinner';
import { formatAgo } from '@/dates';
import { useKeepPeriod } from '@/hooks/use-period';

interface Problem {
  title: string;
  text: string;
  /** The text leads to Ajustes, where it is solved. */
  inSettings?: boolean;
}
const PROBLEMS: Partial<Record<string, Problem>> = {
  SYNC_IN_PROGRESS: { title: 'Hevy ya se está sincronizando', text: 'Intenta de nuevo en un momento.' },
  INVALID_HEVY_KEY: { title: 'Hevy no aceptó tu llave', text: 'Cámbiala en Ajustes', inSettings: true },
  HEVY_NOT_CONFIGURED: { title: 'Hevy no está conectado', text: 'Conéctalo en Ajustes', inSettings: true },
};
const FALLBACK: Problem = {
  title: 'No se pudo sincronizar con Hevy',
  text: 'Tus entrenos siguen como estaban. Intenta de nuevo en un momento.',
};
const NOT_UPDATED: Problem = {
  title: 'No se pudo actualizar la pantalla',
  text: 'Hevy sí se sincronizó. Intenta de nuevo en un momento.',
};

type State = { kind: 'idle' | 'syncing' | 'done' } | { kind: 'failed'; problem: Problem };

function describeHevy({ connected, lastRunAt, failing }: Training['hevy'], { items, nextAfter }: WorkoutPage): string {
  if (!connected) {
    const onlyWatch = nextAfter === null && items.every(({ source }) => source === 'watch');
    return onlyWatch ? 'Solo entrenos del reloj' : 'Hevy no está conectado';
  }
  const ago = lastRunAt && formatAgo(new Date(lastRunAt), new Date());
  if (failing) return ago ? `Hevy no sincroniza desde ${ago}` : 'Hevy no ha podido sincronizar';
  return ago ? `Hevy, ${ago}` : 'Hevy, sin sincronizar todavía';
}

interface SessionsHeaderProps {
  titleId: string;
  hevy: Training['hevy'];
  sessions: WorkoutPage;
  /** Brings the new data to the screen. */
  onSynced: () => Promise<void>;
}

/** The title of the sessions, when Hevy was synced, and the button that syncs it now. */
export function SessionsHeader({ titleId, hevy, sessions, onSynced }: SessionsHeaderProps) {
  const [state, setState] = useState<State>({ kind: 'idle' });
  const keep = useKeepPeriod();
  const syncing = state.kind === 'syncing';

  async function sync() {
    // The button is not disabled while it syncs, so the keyboard does not lose its place.
    if (syncing) return;
    setState({ kind: 'syncing' });
    try {
      await syncHevy();
    } catch (error) {
      const code = error instanceof ApiCallError ? error.code : undefined;
      setState({ kind: 'failed', problem: (code && PROBLEMS[code]) || FALLBACK });
      return;
    }
    try {
      await onSynced();
      setState({ kind: 'done' });
    } catch {
      setState({ kind: 'failed', problem: NOT_UPDATED });
    }
  }

  return (
    <>
      <CardHeader>
        <CardTitle>
          <h2 id={titleId}>Sesiones</h2>
        </CardTitle>
        <CardDescription>{syncing ? 'Sincronizando con Hevy' : describeHevy(hevy, sessions)}</CardDescription>
        <CardAction>
          {hevy.connected ? (
            <Button variant="outline" aria-disabled={syncing} className="aria-disabled:opacity-50" onClick={sync}>
              {syncing && <Spinner role="presentation" aria-label={undefined} className="motion-reduce:animate-none" />}
              {syncing ? 'Sincronizando' : 'Sincronizar ahora'}
            </Button>
          ) : (
            <Button asChild variant="link">
              <Link to={keep('/ajustes')}>Conectar Hevy</Link>
            </Button>
          )}
        </CardAction>
      </CardHeader>
      {/* Always in the page: a screen reader only reads the changes of a status that was already there. */}
      <p role="status" className="sr-only">
        {syncing && 'Sincronizando con Hevy'}
        {state.kind === 'done' && 'Hevy está al día'}
      </p>
      {state.kind === 'failed' && (
        <Alert variant="destructive" className="border-destructive">
          <CircleAlertIcon aria-hidden="true" />
          <AlertTitle className="line-clamp-none text-foreground">{state.problem.title}</AlertTitle>
          <AlertDescription className="text-muted-foreground!">
            {state.problem.inSettings ? (
              // The link covers the whole alert.
              <Link to={keep('/ajustes')} className="text-link underline underline-offset-4 after:absolute after:inset-0 hover:no-underline">
                {state.problem.text}
              </Link>
            ) : (
              state.problem.text
            )}
          </AlertDescription>
        </Alert>
      )}
    </>
  );
}
