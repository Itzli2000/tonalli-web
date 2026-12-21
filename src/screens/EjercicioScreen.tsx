import { useEffect, useState } from 'react';
import { ChevronLeftIcon } from 'lucide-react';
import { Link, useParams, useSearchParams } from 'react-router';
import { getExercise, type Exercise } from '@/api/exercise';
import { ApiCallError } from '@/api/http';
import { useFirstTime } from '@/charts/first-time';
import { lastWith } from '@/charts/session-axis';
import { SessionBars } from '@/charts/SessionBars';
import { SessionLines } from '@/charts/SessionLines';
import { CardFigure } from '@/components/CardFigure';
import { ExerciseRecords } from '@/components/ExerciseRecords';
import { ScreenTitle } from '@/components/ScreenTitle';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { formatPastDay, formatShortDay } from '@/dates';
import { useKeepPeriod } from '@/hooks/use-period';
import { fitsTwoCharts } from '@/hooks/use-wide-screen';
import { describeMuscles } from '@/muscle-names';
import { upToOne } from '@/numbers';

type State = { kind: 'loading' } | { kind: 'unavailable' } | { kind: 'missing' } | { kind: 'ready'; exercise: Exercise };

/** One column, or two from xl, where the title and the figure of a card fit in a line. */
const cardsClass = 'grid gap-4 *:min-w-0 lg:px-2 xl:grid-cols-2 xl:gap-5';

/** Ejercicio: the records of one exercise and its last 90 days. */
export function EjercicioScreen() {
  const { templateId = '' } = useParams();
  // The address has the session it was opened from, so going back finds it open, also after a reload.
  const [params] = useSearchParams();
  const session = params.get('sesion');
  const keep = useKeepPeriod();
  return (
    <>
      <Button asChild variant="link" className="-mb-4 self-start has-[>svg]:px-1">
        <Link to={keep('/entrenos', session === null ? undefined : { sesion: session })}>
          <ChevronLeftIcon />
          Entrenos
        </Link>
      </Button>
      {/* The key keeps an exercise from showing the data of another one. */}
      <Progress key={templateId} templateId={templateId} />
    </>
  );
}

function Progress({ templateId }: { templateId: string }) {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    getExercise(templateId)
      .then((exercise) => active && setState({ kind: 'ready', exercise }))
      .catch((error) => {
        const missing = error instanceof ApiCallError && error.code === 'NOT_FOUND';
        if (active) setState({ kind: missing ? 'missing' : 'unavailable' });
      });
    return () => {
      active = false;
    };
  }, [templateId, attempt]);

  function retry() {
    setState({ kind: 'loading' });
    setAttempt((n) => n + 1);
  }

  if (state.kind === 'loading') return <Loading />;
  if (state.kind === 'ready') return <Report exercise={state.exercise} />;
  const missing = state.kind === 'missing';
  return (
    <Empty role={missing ? undefined : 'alert'}>
      <EmptyHeader>
        <EmptyTitle>
          <h1>{missing ? 'No encontramos este ejercicio' : 'No se pudo cargar este ejercicio'}</h1>
        </EmptyTitle>
      </EmptyHeader>
      {!missing && (
        <EmptyContent>
          <Button onClick={retry}>Reintentar</Button>
        </EmptyContent>
      )}
    </Empty>
  );
}

function Report({ exercise }: { exercise: Exercise }) {
  const { title, primaryMuscle, secondaryMuscles, records, range, sessions, lastDay } = exercise;
  const animate = useFirstTime('ejercicio');
  // In one column only the first chart is on the screen on arrival; the other is already drawn.
  const [inOneRow] = useState(fitsTwoCharts);
  const muscles = describeMuscles(primaryMuscle, secondaryMuscles);
  return (
    <>
      <div className="flex flex-col gap-1.5 px-2">
        <ScreenTitle>
          <span className="wrap-anywhere">{title}</span>
        </ScreenTitle>
        {muscles && <p className="text-[13px] leading-normal text-muted-foreground">{muscles}</p>}
      </div>
      <ExerciseRecords records={records} today={range.to} />
      <div className={cardsClass}>
        {sessions.length > 0 ? (
          <>
            <ProgressCard sessions={sessions} animate={animate} />
            <TonnageCard sessions={sessions} animate={animate && inOneRow} />
          </>
        ) : (
          <NoSessions lastDay={formatPastDay(lastDay, range.to)} />
        )}
      </div>
    </>
  );
}

function NoSessions({ lastDay }: { lastDay: string }) {
  return (
    <Card className="xl:col-span-2">
      <CardHeader>
        <CardTitle>
          <h2>Progresión</h2>
        </CardTitle>
        <CardDescription>Últimos 90 días</CardDescription>
      </CardHeader>
      <Empty className="border border-border">
        <EmptyHeader>
          <EmptyTitle>Sin sesiones en los últimos 90 días</EmptyTitle>
          <EmptyDescription>La última fue el {lastDay}. Tus récords cuentan todo tu historial.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    </Card>
  );
}

interface SessionsProps {
  sessions: Exercise['sessions'];
  animate: boolean;
}

function ProgressCard({ sessions, animate }: SessionsProps) {
  const hasWeights = sessions.some(({ oneRepMaxKg, heaviestKg }) => oneRepMaxKg !== null || heaviestKg !== null);
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Progresión</h2>
        </CardTitle>
        <CardDescription>
          {hasRecords(sessions) ? 'Los círculos huecos son récords' : countText(sessions.length)}
        </CardDescription>
        <LastFigure sessions={sessions} figure="oneRepMaxKg" />
      </CardHeader>
      {hasWeights ? (
        <CardContent>
          <SessionLines sessions={sessions} animate={animate} />
          <p className="text-xs leading-normal text-muted-foreground">
            {sessions.length === 1 && 'Con la siguiente sesión verás la línea. '}
            1RM estimado con Epley: peso × (1 + repeticiones / 30), solo series de 15 repeticiones o menos.
          </p>
        </CardContent>
      ) : (
        <NoWeights />
      )}
    </Card>
  );
}

function TonnageCard({ sessions, animate }: SessionsProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Tonelaje por sesión</h2>
        </CardTitle>
        <CardDescription>Peso × repeticiones de todas las series</CardDescription>
        <LastFigure sessions={sessions} figure="volumeKg" />
      </CardHeader>
      {sessions.some(({ volumeKg }) => volumeKg !== null) ? (
        <CardContent>
          <SessionBars sessions={sessions} animate={animate} />
          {/* Without records the other card says it. */}
          {hasRecords(sessions) && <p className="text-xs leading-normal text-muted-foreground">{countText(sessions.length)}.</p>}
        </CardContent>
      ) : (
        <NoWeights />
      )}
    </Card>
  );
}

function NoWeights() {
  return (
    <Empty>
      <EmptyDescription>Sin pesos en estas sesiones</EmptyDescription>
    </Empty>
  );
}

const hasRecords = (sessions: Exercise['sessions']) => sessions.some(({ isRecord }) => isRecord);

/** "12 sesiones en 90 días" */
const countText = (count: number) => `${count} ${count === 1 ? 'sesión' : 'sesiones'} en 90 días`;

/** The figure of the last session that has it, with its day when it is not the last session. */
function LastFigure({ sessions, figure }: { sessions: Exercise['sessions']; figure: 'oneRepMaxKg' | 'volumeKg' }) {
  const last = lastWith(sessions.map((session) => session[figure]));
  return (
    <CardAction className="text-right">
      {last < 0 ? (
        <p className="text-sm text-muted-foreground">Sin datos</p>
      ) : (
        <>
          <CardFigure value={upToOne.format(sessions[last][figure]!)} unit="kg" />
          {last < sessions.length - 1 && <p className="text-xs text-muted-foreground">{formatShortDay(sessions[last].day)}</p>}
        </>
      )}
    </CardAction>
  );
}

/** The same blocks and heights as the report, so nothing jumps when it arrives. */
function Loading() {
  return (
    <div role="status">
      <h1 className="sr-only">Cargando el ejercicio…</h1>
      <div aria-hidden="true" className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5 px-2">
          <Skeleton className="h-9.5 w-64 lg:h-11.25" />
          <Skeleton className="h-5 w-48" />
        </div>
        <Skeleton className="mx-2 h-17 lg:my-2" />
        <div className={cardsClass}>
          {['Progresión', 'Tonelaje por sesión'].map((name) => (
            <Card key={name}>
              <div className="flex h-10.75 items-start justify-between">
                <Skeleton className="h-10 w-52" />
                <Skeleton className="h-7 w-20" />
              </div>
              <CardContent>
                <Skeleton className="h-55.5" />
                <Skeleton className="h-9 w-3/4" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
