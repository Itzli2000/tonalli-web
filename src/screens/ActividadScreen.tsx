import { useEffect, useId, useState, type ComponentProps, type ReactNode } from 'react';
import { Link } from 'react-router';
import { getActivity, type Activity } from '@/api/activity';
import { hoursSteps } from '@/charts/bars-geometry';
import { BarsWithAverage } from '@/charts/BarsWithAverage';
import { useFirstTime } from '@/charts/first-time';
import { HatchPattern } from '@/charts/HatchPattern';
import { FitnessCard } from '@/components/FitnessCard';
import { hasDayData } from '@/last-days';
import { LastDaysCard } from '@/components/LastDaysCard';
import { ScreenTitle } from '@/components/ScreenTitle';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { formatShortDay } from '@/dates';
import { daysOf, describeDays } from '@/gap-days';
import { useKeepPeriod } from '@/hooks/use-period';
import { duration, whole } from '@/numbers';

type State = { kind: 'loading' } | { kind: 'unavailable' } | { kind: 'ready'; activity: Activity };
type Bars = Activity['stepsBars'];

const hasData = (bars: Bars) => bars.some(({ value }) => value !== null);

/** Whether there is anything to show, in any card. The monthly sleep is in no card. */
function hasAnyData({ activeKcalBars, stepsBars, sleepBars, fitnessMonthly, last14 }: Activity): boolean {
  return (
    [activeKcalBars, stepsBars, sleepBars].some(hasData) ||
    fitnessMonthly.some(({ vo2max, restingHr, hrvSdnn }) => (vo2max ?? restingHr ?? hrvSdnn) !== null) ||
    last14.some(hasDayData)
  );
}

/** One column, or three from xl: with less, the figure and the title of a card do not fit in a line. */
const cardsClass = 'grid gap-4 lg:px-2 xl:grid-cols-3 xl:gap-5';
/** A card that takes the whole row. Without min-w-0 the table would widen the page instead of scrolling. */
const rowClass = 'min-w-0 xl:col-span-3';

/** Actividad: energy, steps and sleep of the last 90 days, fitness by month and the last 14 days. */
export function ActividadScreen() {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    getActivity()
      .then((activity) => active && setState({ kind: 'ready', activity }))
      .catch(() => active && setState({ kind: 'unavailable' }));
    return () => {
      active = false;
    };
  }, [attempt]);

  function retry() {
    setState({ kind: 'loading' });
    setAttempt((n) => n + 1);
  }

  if (state.kind === 'loading') return <Loading />;
  if (state.kind === 'unavailable') {
    return (
      <>
        <Heading />
        <Empty role="alert">
          <EmptyHeader>
            <EmptyTitle>No se pudo cargar tu actividad</EmptyTitle>
          </EmptyHeader>
          <EmptyContent>
            <Button onClick={retry}>Reintentar</Button>
          </EmptyContent>
        </Empty>
      </>
    );
  }
  return hasAnyData(state.activity) ? <Report activity={state.activity} /> : <NoData />;
}

/** The title and the lines that are about every card. */
function Heading({ children }: { children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5 px-2 text-[13px] leading-normal text-muted-foreground lg:mb-2">
      <div className="text-foreground">
        <ScreenTitle>Actividad</ScreenTitle>
      </div>
      {children}
    </div>
  );
}

function NoData() {
  const keep = useKeepPeriod();
  return (
    <>
      <Heading />
      <Empty>
        <EmptyHeader>
          <EmptyTitle>Aún no hay datos</EmptyTitle>
          <EmptyDescription>Tu actividad aparece aquí cuando llega el primer día completo.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild variant="outline">
            <Link to={keep('/ajustes')}>Ir a Ajustes</Link>
          </Button>
        </EmptyContent>
      </Empty>
    </>
  );
}

function Report({ activity }: { activity: Activity }) {
  const { activeKcal, steps, sleep, stepsGoalDays, sleepGoalNights } = activity;
  const animate = useFirstTime('actividad');
  // In one column only the first chart is on the screen on arrival; the others are already drawn.
  const [inOneRow] = useState(() => window.matchMedia?.('(min-width: 80rem)').matches ?? false);

  // Without the watch there are neither calories nor steps. The rest are gaps of one card.
  const noSteps = new Set(daysOf(steps.gaps));
  const noWatch = daysOf(activeKcal.gaps).filter((day) => noSteps.has(day));
  const ownGaps = (gaps: Activity['steps']['gaps'], label: string, unit?: string) => {
    const days = daysOf(gaps).filter((day) => !noWatch.includes(day));
    return days.length > 0 && `${label}: ${describeDays(days, { unit, more: noWatch.length > 0 })}.`;
  };
  const lastWeek = activity.stepsBars.findLast(({ from, to }) => from !== to);
  const under = sleepGoalNights.withData - sleepGoalNights.reached;

  return (
    <>
      <Heading>
        <p>
          Últimos {steps.points.length} días{lastWeek && `: por semana hasta el ${formatShortDay(lastWeek.to)}, por día después`}.
        </p>
        {noWatch.length > 0 && (
          <p className="flex gap-2">
            <HatchKey />
            Sin datos del reloj: {describeDays(noWatch)}
          </p>
        )}
      </Heading>
      <div className={cardsClass}>
        <DailyCard
          name="Gasto diario"
          description="Total, promedio de 7 días"
          missing="Sin datos de calorías activas"
          bars={activity.activeKcalBars}
          averages={activity.totalKcalAvg7}
          barName="Activas"
          averageName="Total, promedio de 7 días"
          lineLabel="Total"
          format={whole.format}
          unit=" kcal"
          animate={animate}
          notes={['Barras: calorías activas. Total = basal + activas.', ownGaps(activeKcal.gaps, 'Sin datos de calorías activas')]}
        />
        <DailyCard
          name="Pasos"
          description="Promedio de 7 días"
          missing="Sin datos de pasos"
          bars={activity.stepsBars}
          averages={activity.stepsAvg7}
          barName="Pasos"
          averageName="Promedio de 7 días"
          averageOfBars
          lineLabel="Promedio"
          goal={activity.stepsGoal}
          format={whole.format}
          animate={animate && inOneRow}
          notes={[
            stepsGoalDays.withData > 0 &&
              `${stepsGoalDays.reached} de ${stepsGoalDays.withData} ${stepsGoalDays.withData === 1 ? 'día' : 'días'} ${stepsGoalDays.reached === 1 ? 'llegó' : 'llegaron'} a la meta.`,
            ownGaps(steps.gaps, 'Sin datos de pasos'),
          ]}
        />
        <DailyCard
          name="Sueño"
          description="Promedio de 7 noches"
          missing="Sin datos de sueño"
          bars={activity.sleepBars}
          averages={activity.sleepAvg7}
          barName="Sueño"
          averageName="Promedio de 7 noches"
          averageOfBars
          goal={activity.sleepGoalMin}
          scaleSteps={hoursSteps}
          format={duration}
          animate={animate && inOneRow}
          notes={[
            sleepGoalNights.withData > 0 &&
              `${under} de ${sleepGoalNights.withData} ${sleepGoalNights.withData === 1 ? 'noche' : 'noches'} bajo la meta.`,
            ownGaps(sleep.gaps, 'Sin datos de sueño', 'noches'),
          ]}
        />
        <FitnessCard months={activity.fitnessMonthly} className={rowClass} />
        <LastDaysCard days={activity.last14} className={rowClass} />
      </div>
    </>
  );
}

/** The hatching of the charts, next to what it means. */
function HatchKey() {
  const id = useId();
  return (
    <svg aria-hidden="true" width={18} height={12} className="mt-1 shrink-0">
      <defs>
        <HatchPattern id={id} />
      </defs>
      <rect x={0.5} y={0.5} width={17} height={11} rx={2.5} fill={`url(#${id})`} className="stroke-border" />
    </svg>
  );
}

interface DailyCardProps extends ComponentProps<typeof BarsWithAverage> {
  description: string;
  /** What the card says without a single day of data. */
  missing: string;
  /** The sentences under the chart. */
  notes: (string | false)[];
}

/** One metric of the 90 days: its latest average, its chart and what to know about it. */
function DailyCard({ description, missing, notes, ...chart }: DailyCardProps) {
  const { name, bars, averages, format, unit } = chart;
  const latest = averages.points.at(-1)?.value ?? null;
  const known = hasData(bars);
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{name}</h2>
        </CardTitle>
        <CardDescription>{description}</CardDescription>
        <CardAction>
          {latest === null ? (
            <p className="text-sm text-muted-foreground">{known ? 'Sin promedio' : 'Sin datos'}</p>
          ) : (
            <p className="text-[22px] leading-tight font-semibold tabular-nums">
              <span>{format(latest)}</span>
              {unit && <span className="ml-0.5 text-sm font-normal text-muted-foreground">{unit}</span>}
            </p>
          )}
        </CardAction>
      </CardHeader>
      {known ? (
        <CardContent>
          <BarsWithAverage {...chart} />
          <p className="text-xs leading-normal text-muted-foreground">{notes.filter(Boolean).join(' ')}</p>
        </CardContent>
      ) : (
        <Empty>
          <EmptyDescription>{missing} en estos {averages.points.length} días</EmptyDescription>
        </Empty>
      )}
    </Card>
  );
}

/** The same blocks and heights as the report, so nothing jumps when it arrives. */
function Loading() {
  return (
    <>
      <Heading>
        <Skeleton className="h-10 w-full max-w-90 lg:h-5" />
      </Heading>
      <div role="status">
        <span className="sr-only">Cargando tu actividad…</span>
        <div aria-hidden="true" className={cardsClass}>
          {['Gasto', 'Pasos', 'Sueño'].map((name) => (
            <Card key={name}>
              <div className="flex h-11 items-start justify-between">
                <Skeleton className="h-9 w-32" />
                <Skeleton className="h-7 w-24" />
              </div>
              <CardContent>
                <Skeleton className="h-45.5 xl:h-50" />
                <Skeleton className="h-4.5 w-3/4" />
              </CardContent>
            </Card>
          ))}
          <Card className={rowClass}>
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-117 xl:h-38" />
          </Card>
          <Card className={rowClass}>
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-140" />
          </Card>
        </div>
      </div>
    </>
  );
}
