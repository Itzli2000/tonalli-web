import { useState } from 'react';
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
import { formatPastDay, formatRange, formatShortPastDay } from '@/dates';
import { useKeepPeriod, usePeriod } from '@/hooks/use-period';
import { usePeriodData } from '@/hooks/use-period-data';
import { apiQuery } from '@/period';
import { PeriodBar } from '@/components/PeriodBar';
import { PeriodContent } from '@/components/PeriodContent';
import { pointLabel, pointWhen, slotsOf, type ExercisePoint } from '@/charts/exercise-points';
import { fitsTwoCharts } from '@/hooks/use-wide-screen';
import { describeMuscles } from '@/muscle-names';
import { upToOne } from '@/numbers';

/** One column, or two from xl, where the title and the figure of a card fit in a line. */
const cardsClass = 'grid gap-4 *:min-w-0 lg:px-2 xl:grid-cols-2 xl:gap-5';

/** Ejercicio: the records of one exercise and its sessions in the period. */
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
  const [period, setPeriod] = usePeriod();
  const { state, retry } = usePeriodData(() => getExercise(templateId, period), apiQuery({ ...period, compare: false }));
  // The title and the records are the same in every period: they stay also when the charts start over after an error.
  const [shown, setShown] = useState<Exercise | null>(null);
  if (state.kind === 'ready' && state.data !== shown) setShown(state.data);

  if (state.kind === 'error') return <Failed error={state.error} onRetry={retry} />;
  if (shown === null) return <Loading />;
  return (
    <>
      <Header exercise={shown} />
      <PeriodBar period={period} onChange={setPeriod} comparable={false} />
      <ExerciseRecords records={shown.records} today={shown.range.to} />
      {state.kind === 'ready' ? (
        <PeriodContent of={state} className={cardsClass}>
          <Charts exercise={state.data} />
        </PeriodContent>
      ) : (
        <div role="status" className={cardsClass}>
          <span className="sr-only">Cargando el ejercicio…</span>
          <div aria-hidden="true" className="contents">
            <CardSkeletons />
          </div>
        </div>
      )}
    </>
  );
}

function Failed({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const missing = error instanceof ApiCallError && error.code === 'NOT_FOUND';
  return (
    <Empty role={missing ? undefined : 'alert'}>
      <EmptyHeader>
        <EmptyTitle>
          <h1>{missing ? 'No encontramos este ejercicio' : 'No se pudo cargar este ejercicio'}</h1>
        </EmptyTitle>
      </EmptyHeader>
      {!missing && (
        <EmptyContent>
          <Button onClick={onRetry}>Reintentar</Button>
        </EmptyContent>
      )}
    </Empty>
  );
}

function Header({ exercise: { title, primaryMuscle, secondaryMuscles } }: { exercise: Exercise }) {
  const muscles = describeMuscles(primaryMuscle, secondaryMuscles);
  return (
    <div className="flex flex-col gap-1.5 px-2">
      <ScreenTitle>
        <span className="wrap-anywhere">{title}</span>
      </ScreenTitle>
      {muscles && <p className="text-[13px] leading-normal text-muted-foreground">{muscles}</p>}
    </div>
  );
}

/** The days of each period, as the API calls it, for the card without sessions. Your dates are named. */
const SPANS: Record<Exclude<Exercise['period']['key'], 'custom'>, string> = {
  '7d': 'Últimos 7 días',
  '30d': 'Últimos 30 días',
  '90d': 'Últimos 90 días',
  ytd: 'Este año',
  all: 'Todo tu historial',
};

function Charts({ exercise }: { exercise: Exercise }) {
  const { sessions, lastDay, range, period } = exercise;
  const animate = useFirstTime('ejercicio');
  // In one column only the first chart is on the screen on arrival; the other is already drawn.
  const [inOneRow] = useState(fitsTwoCharts);
  if (sessions.length === 0) {
    const span = period.key === 'custom' ? `Del ${formatRange(range.from, range.to)}` : SPANS[period.key];
    return <NoSessions span={span} lastDay={formatPastDay(lastDay, range.to)} />;
  }
  return (
    <>
      <ProgressCard exercise={exercise} animate={animate} />
      <TonnageCard exercise={exercise} animate={animate && inOneRow} />
    </>
  );
}

function NoSessions({ span, lastDay }: { span: string; lastDay: string }) {
  return (
    <Card className="xl:col-span-2">
      <CardHeader>
        <CardTitle>
          <h2>Progresión</h2>
        </CardTitle>
        <CardDescription>{span}</CardDescription>
      </CardHeader>
      <Empty className="border border-border">
        <EmptyHeader>
          <EmptyTitle>Sin sesiones en este periodo</EmptyTitle>
          <EmptyDescription>La última fue el {lastDay}. Tus récords cuentan todo tu historial.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    </Card>
  );
}

interface CardProps {
  exercise: Exercise;
  animate: boolean;
}

const UNITS = { week: 'semana', month: 'mes' } as const;

function ProgressCard({ exercise, animate }: CardProps) {
  const { sessions, points, range } = exercise;
  const unit = points[0]?.unit ?? 'session';
  const hasWeights = sessions.some(({ oneRepMaxKg, heaviestKg }) => oneRepMaxKg !== null || heaviestKg !== null);
  const records = hasRecords(points) ? 'Los círculos huecos son récords' : null;
  const description =
    unit === 'session' ? (records ?? countText(exercise)) : `Lo mejor de cada ${UNITS[unit]}${records ? `. ${records}` : ''}`;
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Progresión</h2>
        </CardTitle>
        <CardDescription>{description}</CardDescription>
        <LastFigure exercise={exercise} figure="oneRepMaxKg" />
      </CardHeader>
      {hasWeights ? (
        <CardContent>
          <SessionLines points={points} today={range.to} animate={animate} />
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

function TonnageCard({ exercise, animate }: CardProps) {
  const { sessions, points, range } = exercise;
  const unit = points[0]?.unit ?? 'session';
  // Grouped, the other card does not count the sessions.
  const counted = unit !== 'session' || hasRecords(points);
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Tonelaje por sesión</h2>
        </CardTitle>
        <CardDescription>
          {unit === 'session'
            ? 'Peso × repeticiones de todas las series'
            : `Peso × repeticiones, promedio de las sesiones de cada ${UNITS[unit]}`}
        </CardDescription>
        <LastFigure exercise={exercise} figure="volumeKg" />
      </CardHeader>
      {sessions.some(({ volumeKg }) => volumeKg !== null) ? (
        <CardContent>
          <SessionBars points={points} today={range.to} animate={animate} />
          {counted && <p className="text-xs leading-normal text-muted-foreground">{countText(exercise)}.</p>}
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

const hasRecords = (points: ExercisePoint[]) => points.some(({ isRecord }) => isRecord);

/**
 * "12 sesiones en este periodo"; grouped, "150 sesiones desde el 10 mar 2025", with the months that
 * have none, which are gaps in the charts.
 */
function countText({ sessions, points, range }: Exercise): string {
  const count = `${sessions.length} ${sessions.length === 1 ? 'sesión' : 'sesiones'}`;
  if (points[0]?.unit !== 'month' && points[0]?.unit !== 'week') return `${count} en este periodo`;
  const since = `${count} desde el ${formatShortPastDay(sessions[0].day, range.to)}`;
  const empty = slotsOf(points).filter(({ unit, volumeKg, oneRepMaxKg, heaviestKg }) => unit === 'month' && volumeKg === null && oneRepMaxKg === null && heaviestKg === null);
  if (empty.length === 0) return since;
  const names = empty.map((month) => pointLabel(month, range.to));
  return `${since}. Sin sesiones en ${names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} y ${names.at(-1)}`}`;
}

/**
 * The figure of the last session that has it, with its day when it is not the last session. Grouped, the
 * figure of the last week or month, which says which one.
 */
function LastFigure({ exercise: { sessions, points, range }, figure }: { exercise: Exercise; figure: 'oneRepMaxKg' | 'volumeKg' }) {
  const grouped = points[0] !== undefined && points[0].unit !== 'session';
  const marks: { value: number | null; when: string }[] = grouped
    ? points.map((point) => ({ value: point[figure], when: pointWhen(point, range.to) }))
    : sessions.map((session) => ({ value: session[figure], when: formatShortPastDay(session.day, range.to) }));
  const last = lastWith(marks.map(({ value }) => value));
  return (
    <CardAction className="text-right">
      {last < 0 ? (
        <p className="text-sm text-muted-foreground">Sin datos</p>
      ) : (
        <>
          <CardFigure value={upToOne.format(marks[last].value!)} unit="kg" />
          {(grouped || last < marks.length - 1) && <p className="text-xs text-muted-foreground">{marks[last].when}</p>}
        </>
      )}
    </CardAction>
  );
}

const CARD_NAMES = ['Progresión', 'Tonelaje por sesión'];

/** The two cards of the charts, as blocks of their size. */
function CardSkeletons() {
  return CARD_NAMES.map((name) => (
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
  ));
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
          <CardSkeletons />
        </div>
      </div>
    </div>
  );
}
