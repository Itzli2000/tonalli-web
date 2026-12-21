import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { getTraining, type Training } from '@/api/training';
import { getWorkouts, type WorkoutPage } from '@/api/workouts';
import { useFirstTime } from '@/charts/first-time';
import { MonthlyCounts } from '@/charts/MonthlyCounts';
import { MuscleSetsCard } from '@/components/MuscleSetsCard';
import { ScreenTitle } from '@/components/ScreenTitle';
import { SessionCard } from '@/components/SessionDetail';
import { SessionsCard } from '@/components/SessionsCard';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { formatMonth } from '@/dates';
import { useKeepPeriod } from '@/hooks/use-period';
import { useWideScreen } from '@/hooks/use-wide-screen';

interface Data {
  training: Training;
  /** Every page loaded so far, as one. */
  sessions: WorkoutPage;
  /** How many times Hevy was synced since the screen loaded. */
  synced: number;
}
type State = { kind: 'loading' } | { kind: 'unavailable' } | ({ kind: 'ready' } & Data);

/** One column, or two from lg. min-w-0 lets a long name wrap instead of widening its card. */
const cardsClass = 'grid gap-4 *:min-w-0 lg:grid-cols-2 lg:gap-5 lg:px-2';

const hasMonths = ({ months }: Training) => months.some(({ total }) => total !== null);

/** Months and muscles end yesterday, so a first session of today is only in the list. */
const hasAnyData = ({ training, sessions }: Data) =>
  hasMonths(training) || training.muscles !== null || sessions.items.length > 0;

async function load() {
  const [training, sessions] = await Promise.all([getTraining(), getWorkouts()]);
  return { training, sessions };
}

/** Entrenos: workouts of the last 6 months, sets per muscle group and every session. */
export function EntrenosScreen() {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    load()
      .then((data) => active && setState({ kind: 'ready', ...data, synced: 0 }))
      .catch(() => active && setState({ kind: 'unavailable' }));
    return () => {
      active = false;
    };
  }, [attempt]);

  function retry() {
    setState({ kind: 'loading' });
    setAttempt((n) => n + 1);
  }

  function addSessions({ items, nextAfter }: WorkoutPage, after: string) {
    setState((now) => {
      // A sync can replace the list while a page is on its way. Then that page does not follow it.
      if (now.kind !== 'ready' || now.sessions.nextAfter !== after) return now;
      return { ...now, sessions: { items: [...now.sessions.items, ...items], nextAfter } };
    });
  }

  async function reload() {
    const data = await load();
    setState((now) => ({ kind: 'ready', ...data, synced: now.kind === 'ready' ? now.synced + 1 : 0 }));
  }

  return (
    <>
      <div className="flex flex-col gap-1.5 px-2 lg:mb-2">
        <ScreenTitle>Entrenos</ScreenTitle>
        <p className="text-[13px] leading-normal text-muted-foreground">Lo que entrenaste y cuánto</p>
      </div>
      {state.kind === 'loading' && <Loading />}
      {state.kind === 'unavailable' && (
        <Empty role="alert">
          <EmptyHeader>
            <EmptyTitle>No se pudieron cargar tus entrenos</EmptyTitle>
          </EmptyHeader>
          <EmptyContent>
            <Button onClick={retry}>Reintentar</Button>
          </EmptyContent>
        </Empty>
      )}
      {state.kind === 'ready' && (hasAnyData(state) ? <Report {...state} onMore={addSessions} onSynced={reload} /> : <NoData />)}
    </>
  );
}

function NoData() {
  const keep = useKeepPeriod();
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>Aún no hay datos</EmptyTitle>
        <EmptyDescription>Tus entrenos aparecen aquí cuando llega el primero, de Hevy o del reloj.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button asChild variant="outline">
          <Link to={keep('/ajustes')}>Ir a Ajustes</Link>
        </Button>
      </EmptyContent>
    </Empty>
  );
}

interface ReportProps extends Data {
  onMore: (next: WorkoutPage, after: string) => void;
  onSynced: () => Promise<void>;
}

function Report({ training, sessions, synced, onMore, onSynced }: ReportProps) {
  const animate = useFirstTime('entrenos');
  // In one column only the first card is on the screen on arrival; the others are already drawn.
  const wide = useWideScreen();
  const [inOneRow] = useState(wide);

  // The open session lives in the address, so it is still open on coming back to the screen. Without
  // one it is the newest of Hevy. Empty means closed, which only the list of a phone can do.
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const keep = useKeepPeriod();
  const newest = sessions.items.find(({ source }) => source !== 'watch')?.id ?? '';
  const asked = params.get('sesion') ?? newest;
  const openId = wide ? asked || newest : asked;
  const open = (id: string) => void navigate(keep('/entrenos', { sesion: id }), { replace: true, preventScrollReset: true });
  // On a phone, one from a page that is not loaded has no row to open in.
  const ownCard = openId !== '' && (wide || sessions.items.every(({ id }) => id !== openId));

  return (
    <div className={cardsClass}>
      <MonthsCard training={training} animate={animate} />
      <MuscleSetsCard muscles={training.muscles} animate={animate && inOneRow} />
      {ownCard && !wide && <SessionCard key={openId} id={openId} synced={synced} />}
      <SessionsCard
        sessions={sessions}
        onMore={onMore}
        hevy={training.hevy}
        onSynced={onSynced}
        synced={synced}
        openId={openId}
        onOpen={open}
        className={wide && !ownCard ? 'col-span-2' : undefined}
      />
      {ownCard && wide && <SessionCard key={openId} id={openId} synced={synced} />}
    </div>
  );
}

function MonthsCard({ training, animate }: { training: Training; animate: boolean }) {
  const { months } = training;
  const { month, total } = months[months.length - 1];
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Entrenos por mes</h2>
        </CardTitle>
        {total !== null && (
          <CardDescription>
            {total} en {formatMonth(month)}
          </CardDescription>
        )}
      </CardHeader>
      {hasMonths(training) ? (
        <CardContent>
          <MonthlyCounts months={months} animate={animate} />
          <p className="text-xs leading-normal text-muted-foreground">Las tres filas usan la misma escala.</p>
        </CardContent>
      ) : (
        <Empty>
          <EmptyDescription>Sin datos en estos {months.length} meses</EmptyDescription>
        </Empty>
      )}
    </Card>
  );
}

/** The same blocks and heights as the report, so nothing jumps when it arrives. */
function Loading() {
  return (
    <div role="status">
      <span className="sr-only">Cargando tus entrenos…</span>
      <div aria-hidden="true" className={cardsClass}>
        {['Entrenos por mes', 'Series por semana'].map((name) => (
          <Card key={name}>
            <Skeleton className="h-10.75 w-52" />
            <CardContent>
              <Skeleton className="h-54" />
              <Skeleton className="h-4.5 w-3/4" />
            </CardContent>
          </Card>
        ))}
        {['Sesiones', 'Sesión abierta'].map((name) => (
          <Card key={name} className="last:max-lg:hidden">
            <Skeleton className="h-10.75 w-24" />
            <Skeleton className="h-86" />
          </Card>
        ))}
      </div>
    </div>
  );
}
