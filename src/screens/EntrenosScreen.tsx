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
import { ComparisonTable } from '@/components/ComparisonTable';
import { PeriodBar } from '@/components/PeriodBar';
import { PeriodContent } from '@/components/PeriodContent';
import { comparedDates } from '@/change';
import { upToOne } from '@/numbers';
import { useKeepPeriod, usePeriod } from '@/hooks/use-period';
import { usePeriodData, type PeriodData } from '@/hooks/use-period-data';
import { useWideScreen } from '@/hooks/use-wide-screen';
import { apiQuery } from '@/period';

interface Sessions {
  /** Every page loaded so far, as one. */
  page: WorkoutPage;
  /** How many times Hevy was synced since the screen loaded. */
  synced: number;
}
type SessionsState = { kind: 'loading' } | { kind: 'error' } | ({ kind: 'ready' } & Sessions);

/** One column, or two from lg. min-w-0 lets a long name wrap instead of widening its card. */
const cardsClass = 'grid gap-4 *:min-w-0 lg:grid-cols-2 lg:gap-5 lg:px-2';

/** The two cards of the period, which take the first row of the others. */
const periodCardsClass = 'grid gap-4 *:min-w-0 lg:col-span-2 lg:grid-cols-2 lg:gap-5';

const hasMonths = ({ months }: Training) => months.some(({ total }) => total !== null);

/**
 * Entrenos: workouts per month, sets per muscle group and every session. The cards follow the period;
 * the sessions are the same in every period, so they load once and stay as they are.
 */
export function EntrenosScreen() {
  const [period, setPeriod] = usePeriod();
  const query = apiQuery(period);
  const training = usePeriodData(() => getTraining(period), query);
  const [sessions, setSessions] = useState<SessionsState>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  // The state of Hevy comes with the cards. The sessions keep the last one while a new period loads.
  const [hevy, setHevy] = useState<Training['hevy'] | null>(null);
  if (training.state.kind === 'ready' && training.state.data.hevy !== hevy) setHevy(training.state.data.hevy);

  useEffect(() => {
    let active = true;
    getWorkouts()
      .then((page) => active && setSessions({ kind: 'ready', page, synced: 0 }))
      .catch(() => active && setSessions({ kind: 'error' }));
    return () => {
      active = false;
    };
  }, [attempt]);

  function retry() {
    if (training.state.kind === 'error') training.retry();
    if (sessions.kind === 'error') {
      setSessions({ kind: 'loading' });
      setAttempt((n) => n + 1);
    }
  }

  function addSessions({ items, nextAfter }: WorkoutPage, after: string) {
    setSessions((now) => {
      // A sync can replace the list while a page is on its way. Then that page does not follow it.
      if (now.kind !== 'ready' || now.page.nextAfter !== after) return now;
      return { ...now, page: { items: [...now.page.items, ...items], nextAfter } };
    });
  }

  /** After syncing, the cards of the period shown and the sessions, together. */
  async function reload() {
    const [cards, page] = await Promise.all([getTraining(period), getWorkouts()]);
    setSessions((now) => ({ kind: 'ready', page, synced: now.kind === 'ready' ? now.synced + 1 : 0 }));
    training.show(cards, query);
  }

  // Months and muscles end yesterday, so a first session of today is only in the list.
  const noData =
    training.state.kind === 'ready' && training.state.data.period.firstDay === null && sessions.kind === 'ready' && sessions.page.items.length === 0;
  // Until the cards arrive once, the sessions have no state of Hevy to show.
  const failed = sessions.kind === 'error' || (training.state.kind === 'error' && hevy === null);
  const dates = training.state.kind === 'ready' ? comparedDates(training.state.data.comparison, training.state.data.asOf) : null;
  // Until it is known there is no data at all, the period can be changed and the report opened.
  const days = training.state.kind === 'ready' && !training.state.waiting ? training.state.data.period.range : null;
  const waiting = training.state.kind === 'ready' && training.state.waiting;
  const bar = !noData && <PeriodBar period={period} onChange={setPeriod} report="entrenos" dates={dates} waiting={waiting} days={days} />;

  return (
    <>
      <div className="flex flex-col gap-1.5 px-2 lg:mb-2">
        <ScreenTitle>Entrenos</ScreenTitle>
        <p className="text-[13px] leading-normal text-muted-foreground">Lo que entrenaste y cuánto</p>
      </div>
      {bar}
      {failed ? (
        <Failed onRetry={retry} />
      ) : sessions.kind === 'loading' || hevy === null ? (
        <Loading />
      ) : noData ? (
        <NoData />
      ) : (
        <>
          <Report training={training.state} sessions={sessions} hevy={hevy} onRetry={retry} onMore={addSessions} onSynced={reload} />
        </>
      )}
    </>
  );
}

function Failed({ onRetry, className }: { onRetry: () => void; className?: string }) {
  return (
    <Empty role="alert" className={className}>
      <EmptyHeader>
        <EmptyTitle>No se pudieron cargar tus entrenos</EmptyTitle>
      </EmptyHeader>
      <EmptyContent>
        <Button onClick={onRetry}>Reintentar</Button>
      </EmptyContent>
    </Empty>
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

interface ReportProps {
  training: PeriodData<Training>;
  sessions: Sessions;
  hevy: Training['hevy'];
  onRetry: () => void;
  onMore: (next: WorkoutPage, after: string) => void;
  onSynced: () => Promise<void>;
}

function Report({ training, sessions: { page, synced }, hevy, onRetry, onMore, onSynced }: ReportProps) {
  const wide = useWideScreen();

  // The open session lives in the address, so it is still open on coming back to the screen. Without
  // one it is the newest of Hevy. Empty means closed, which only the list of a phone can do.
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const keep = useKeepPeriod();
  const newest = page.items.find(({ source }) => source !== 'watch')?.id ?? '';
  const asked = params.get('sesion') ?? newest;
  const openId = wide ? asked || newest : asked;
  const open = (id: string) => void navigate(keep('/entrenos', { sesion: id }), { replace: true, preventScrollReset: true });
  // On a phone, one from a page that is not loaded has no row to open in.
  const ownCard = openId !== '' && (wide || page.items.every(({ id }) => id !== openId));

  return (
    <div className={cardsClass}>
      {training.kind === 'loading' && <CardsLoading />}
      {training.kind === 'error' && <Failed onRetry={onRetry} className="lg:col-span-2" />}
      {training.kind === 'ready' && (
        <PeriodContent of={training} className={periodCardsClass}>
          <PeriodCards training={training.data} />
        </PeriodContent>
      )}
      {ownCard && !wide && <SessionCard key={openId} id={openId} synced={synced} />}
      <SessionsCard
        sessions={page}
        onMore={onMore}
        hevy={hevy}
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

function PeriodCards({ training }: { training: Training }) {
  const animate = useFirstTime('entrenos');
  // In one column only the first card is on the screen on arrival; the others are already drawn.
  const wide = useWideScreen();
  const [inOneRow] = useState(wide);
  return (
    <>
      <MonthsCard training={training} animate={animate} />
      <MuscleSetsCard muscles={training.muscles} comparison={setsComparisonOf(training)} animate={animate && inOneRow} />
    </>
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
          {training.comparison && training.workoutsComparison && (
            <ComparisonTable
              caption="Entrenos por semana, antes y ahora"
              kind={training.comparison.kind}
              asOf={training.asOf}
              {...training.workoutsComparison}
              rows={training.workoutsComparison.rows.map(({ key, ...row }) => ({ name: KINDS[key] ?? key, ...row }))}
              format={(value) => upToOne.format(value)}
            />
          )}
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

/** The rows of the workouts table, as the rows of the chart. */
const KINDS: Record<string, string> = { strength: 'Fuerza', cardio: 'Cardio', other: 'Otro' };

function setsComparisonOf({ comparison, setsComparison, asOf }: Training) {
  return comparison && setsComparison ? { kind: comparison.kind, asOf, sets: setsComparison } : undefined;
}

const CARD_NAMES = ['Entrenos por mes', 'Series por semana'];

/** The two cards of the period, as blocks of their size. */
function CardSkeletons() {
  return CARD_NAMES.map((name) => (
    <Card key={name}>
      <Skeleton className="h-10.75 w-52" />
      <CardContent>
        <Skeleton className="h-54" />
        <Skeleton className="h-4.5 w-3/4" />
      </CardContent>
    </Card>
  ));
}

/** After an error: the two cards of the period load, and the sessions next to them stay. */
function CardsLoading() {
  return (
    <div role="status" className="contents">
      <span className="sr-only">Cargando tus entrenos…</span>
      <div aria-hidden="true" className="contents">
        <CardSkeletons />
      </div>
    </div>
  );
}

/** The same blocks and heights as the report, so nothing jumps when it arrives. */
function Loading() {
  return (
    <div role="status">
      <span className="sr-only">Cargando tus entrenos…</span>
      <div aria-hidden="true" className={cardsClass}>
        <CardSkeletons />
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
