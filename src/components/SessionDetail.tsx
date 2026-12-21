import { useEffect, useState } from 'react';
import { ApiCallError } from '@/api/http';
import { getWorkout, type Workout } from '@/api/workouts';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader } from '@/components/ui/empty';
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemTitle } from '@/components/ui/item';
import { Skeleton } from '@/components/ui/skeleton';
import { upToOne } from '@/numbers';
import { bestSetText, describeSession, setsText } from '@/session-text';

type State = { kind: 'loading' } | { kind: 'unavailable' } | { kind: 'missing' } | { kind: 'ready'; workout: Workout };

interface SessionProps {
  id: string;
  /** Another number reads the session again. What it shows stays until the answer, also if it fails. */
  synced: number;
}

/** Loads one session. Whoever uses it has the id as key, so a session never shows the data of another one. */
function useWorkout({ id, synced }: SessionProps) {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    getWorkout(id)
      .then((workout) => active && setState({ kind: 'ready', workout }))
      .catch((error) => {
        const missing = error instanceof ApiCallError && error.code === 'NOT_FOUND';
        if (!active) return;
        if (missing) setState({ kind: 'missing' });
        else setState((now) => (now.kind === 'ready' ? now : { kind: 'unavailable' }));
      });
    return () => {
      active = false;
    };
  }, [id, attempt, synced]);

  function retry() {
    setState({ kind: 'loading' });
    setAttempt((n) => n + 1);
  }

  return { state, retry };
}

/** The exercises of a session, for the list that opens it in its place. */
export function SessionExercises(props: SessionProps) {
  return <Exercises {...useWorkout(props)} />;
}

/** A session in its own card, with its name and its total. */
export function SessionCard(props: SessionProps) {
  const { state, retry } = useWorkout(props);
  return (
    <Card>
      {/* The list next to it can be much longer, and what it opens must be in sight. */}
      <div className="flex flex-col gap-4 lg:sticky lg:top-4">
        {state.kind === 'ready' && (
          <CardHeader>
            <CardTitle>
              <h2 className="wrap-anywhere">{state.workout.title ?? 'Sesión'}</h2>
            </CardTitle>
            <CardDescription>{describeSession(state.workout)}</CardDescription>
            {state.workout.volumeKg !== null && (
              <CardAction>
                <p className="text-[22px] leading-tight font-semibold tabular-nums">
                  <span>{upToOne.format(state.workout.volumeKg)}</span>
                  <span className="text-sm font-normal text-muted-foreground"> kg</span>
                </p>
              </CardAction>
            )}
          </CardHeader>
        )}
        {state.kind === 'loading' && <Skeleton className="h-10.75 w-40" />}
        <Exercises state={state} retry={retry} />
      </div>
    </Card>
  );
}

function Exercises({ state, retry }: ReturnType<typeof useWorkout>) {
  if (state.kind === 'loading') {
    return (
      <div role="status">
        <span className="sr-only">Cargando la sesión…</span>
        <Skeleton className="ml-3 h-60" />
      </div>
    );
  }
  if (state.kind === 'unavailable') {
    return (
      <Empty role="alert">
        <EmptyHeader>
          <EmptyDescription>No se pudo cargar esta sesión</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button variant="outline" onClick={retry}>
            Reintentar
          </Button>
        </EmptyContent>
      </Empty>
    );
  }
  if (state.kind === 'missing' || state.workout.exercises.length === 0) {
    return (
      <Empty>
        <EmptyDescription>
          {state.kind === 'missing' ? 'No encontramos esta sesión' : 'Esta sesión no tiene ejercicios'}
        </EmptyDescription>
      </Empty>
    );
  }
  return (
    <ItemGroup aria-label="Ejercicios" className="ml-3 border-l-2 border-sidebar-accent pl-3">
      {state.workout.exercises.map(({ position, title, sets, best, volumeKg }) => {
        const bestText = best && bestSetText(best);
        return (
          <Item key={position} role="listitem" size="sm" className="flex-nowrap rounded-none border-0 border-border px-0 py-2 not-last:border-b">
            <ItemContent className="min-w-0">
              <ItemTitle className="font-normal wrap-anywhere">{title}</ItemTitle>
              <ItemDescription className="line-clamp-none text-[13px]">
                {sets === 0 ? 'Solo calentamiento' : setsText(sets)}
                {bestText && `, mejor ${bestText}`}
              </ItemDescription>
            </ItemContent>
            {volumeKg !== null && (
              <ItemActions className="shrink-0 text-[13px] text-muted-foreground tabular-nums">{upToOne.format(volumeKg)} kg</ItemActions>
            )}
          </Item>
        );
      })}
    </ItemGroup>
  );
}
