import { useId, useState, type ComponentProps, type ReactNode } from 'react';
import { ComparisonFigures } from '@/components/ComparisonFigures';
import { cn } from 'cn';
import { getActivity, type Activity } from '@/api/activity';
import { hoursSteps } from '@/charts/bars-geometry';
import { BarsWithAverage } from '@/charts/BarsWithAverage';
import { useFirstTime } from '@/charts/first-time';
import { HatchPattern } from '@/charts/HatchPattern';
import { FitnessCard } from '@/components/FitnessCard';
import { LoadError } from '@/components/LoadError';
import { NoData } from '@/components/NoData';
import { PeriodBar } from '@/components/PeriodBar';
import { PeriodContent } from '@/components/PeriodContent';
import { hasDayData } from '@/last-days';
import { LastDaysCard } from '@/components/LastDaysCard';
import { ScreenTitle } from '@/components/ScreenTitle';
import { WAITING_CLASS } from '@/components/waiting-class';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Empty, EmptyDescription } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { comparedDates } from '@/change';
import { daysBetween, formatShortDay, formatShortPastRange } from '@/dates';
import { daysOf, describeDays } from '@/gap-days';
import { usePeriod } from '@/hooks/use-period';
import { usePeriodData } from '@/hooks/use-period-data';
import { duration, whole } from '@/numbers';
import { apiQuery } from '@/period';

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

/** Actividad: energy, steps and sleep of the period of the address, fitness by month and the last 14 days. */
export function ActividadScreen() {
  const [period, setPeriod] = usePeriod();
  const { state, retry } = usePeriodData(() => getActivity(period), apiQuery(period));
  // Without any data the only step is Ajustes. The monthly figures can come without a first day of the period.
  const noData = state.kind === 'ready' && state.data.period.firstDay === null && !hasAnyData(state.data);

  return (
    <>
      <Heading>
        {state.kind === 'loading' && <Skeleton className="h-10 w-full max-w-90 lg:h-5" />}
        {state.kind === 'ready' && !noData && <AboutEveryCard activity={state.data} waiting={state.waiting} />}
      </Heading>
      {!noData && (
        <PeriodBar
          period={period}
          onChange={setPeriod}
          report="actividad"
          dates={state.kind === 'ready' ? comparedDates(state.data.comparison, state.data.asOf) : null}
          waiting={state.kind === 'ready' && state.waiting}
          days={state.kind === 'ready' && !state.waiting ? state.data.period.range : null}
        />
      )}
      {state.kind === 'loading' && <Loading />}
      {state.kind === 'error' && <LoadError title="No se pudo cargar tu actividad" onRetry={retry} />}
      {state.kind === 'ready' && (
        <PeriodContent of={state}>
          {noData ? (
            <NoData description={`Tu actividad aparece aquí cuando ${state.data.period.unit === 'day' ? 'llegan los primeros datos' : 'llega el primer día completo'}.`} />
          ) : (
            <Report activity={state.data} />
          )}
        </PeriodContent>
      )}
    </>
  );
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

const UNIT_NAMES = { day: 'día', week: 'semana', month: 'mes' } as const;

/** How the bars are grouped: by week and then by day in 90 d, otherwise one unit for the whole period. */
function groupingText({ stepsBars, period, steps, asOf }: Activity): string {
  const lastWeek = stepsBars.findLast(({ unit }) => unit === 'week');
  if (lastWeek && stepsBars.at(-1)!.unit === 'day') return `Por semana hasta el ${formatShortDay(lastWeek.to)}, por día después.`;
  return `Una barra por ${UNIT_NAMES[stepsBars[0].unit]}, del ${formatShortPastRange(period.range ?? steps.range, asOf)}.`;
}

const capitalized = (text: string) => text[0].toUpperCase() + text.slice(1);

/** Without the watch there are neither calories nor steps. The rest are gaps of one card. */
function daysWithoutWatch({ activeKcal, steps }: Activity): string[] {
  const noSteps = new Set(daysOf(steps.gaps));
  return daysOf(activeKcal.gaps).filter((day) => noSteps.has(day));
}

/** The lines under the title, which are of the cards on the screen and dim with them. */
function AboutEveryCard({ activity, waiting }: { activity: Activity; waiting: boolean }) {
  const noWatch = daysWithoutWatch(activity);
  return (
    <div className={cn('flex flex-col gap-1.5', waiting && WAITING_CLASS)}>
      <p>{groupingText(activity)}</p>
      {noWatch.length > 0 && (
        <p className="flex gap-2">
          <HatchKey />
          Sin datos del reloj: {describeDays(noWatch)}
        </p>
      )}
    </div>
  );
}

function Report({ activity }: { activity: Activity }) {
  const { activeKcal, steps, sleep, stepsGoalDays, sleepGoalNights, comparison, comparisons, averages } = activity;
  // By days the figure of a card is the average of the period, as in "Ahora" and Informe; by weeks, that of the last 7 days.
  const range = activity.period.range ?? steps.range;
  const count = averages ? daysBetween(range.from, range.to) + 1 : 7;
  const averageOf = (one: string, many: string) => `promedio de ${count} ${count === 1 ? one : many}`;
  // With "Comparar", the figures go under the chart of each card.
  const compare = (key: 'totalKcal' | 'steps' | 'sleepMin', unit?: string, format: (value: number) => string = whole.format) =>
    comparison &&
    comparisons && <ComparisonFigures comparison={comparisons[key]} kind={comparison.kind} asOf={activity.asOf} format={format} unit={unit} />;
  const animate = useFirstTime('actividad');
  // In one column only the first chart is on the screen on arrival; the others are already drawn.
  const [inOneRow] = useState(() => window.matchMedia?.('(min-width: 80rem)').matches ?? false);

  const noWatch = daysWithoutWatch(activity);
  const ownGaps = (gaps: Activity['steps']['gaps'], label: string, unit?: string) => {
    const days = daysOf(gaps).filter((day) => !noWatch.includes(day));
    return days.length > 0 && `${label}: ${describeDays(days, { unit, more: noWatch.length > 0 })}.`;
  };
  const under = sleepGoalNights.withData - sleepGoalNights.reached;

  return (
    <div className={cardsClass}>
      <DailyCard
        name="Gasto diario"
        description={`Total, ${averageOf('día', 'días')}`}
        average={averages?.totalKcal}
        missing="Sin datos de calorías activas"
        bars={activity.activeKcalBars}
        averages={activity.totalKcalAvg7}
        barName="Activas"
        averageName="Total, promedio de 7 días"
        lineLabel="Total"
        format={whole.format}
        unit=" kcal"
        animate={animate}
        asOf={activity.asOf}
        compared={compare('totalKcal', 'kcal')}
        notes={['Barras: calorías activas. Total = basal + activas.', ownGaps(activeKcal.gaps, 'Sin datos de calorías activas')]}
      />
      <DailyCard
        name="Pasos"
        description={capitalized(averageOf('día', 'días'))}
        average={averages?.steps}
        missing="Sin datos de pasos"
        bars={activity.stepsBars}
        averages={activity.stepsAvg7}
        barName="Pasos"
        averageName="Promedio de 7 días"
        averageOfBars
        lineLabel={averages ? 'Promedio de 7 días' : 'Promedio'}
        goal={activity.stepsGoal}
        format={whole.format}
        animate={animate && inOneRow}
        asOf={activity.asOf}
        compared={compare('steps')}
        notes={[
          stepsGoalDays.withData > 0 &&
            `${stepsGoalDays.reached} de ${stepsGoalDays.withData} ${stepsGoalDays.withData === 1 ? 'día' : 'días'} ${stepsGoalDays.reached === 1 ? 'llegó' : 'llegaron'} a la meta.`,
          ownGaps(steps.gaps, 'Sin datos de pasos'),
        ]}
      />
      <DailyCard
        name="Sueño"
        description={capitalized(averageOf('noche', 'noches'))}
        average={averages?.sleepMin}
        missing="Sin datos de sueño"
        bars={activity.sleepBars}
        averages={activity.sleepAvg7}
        barName="Sueño"
        averageName="Promedio de 7 noches"
        averageLabel={averages && 'Promedio de 7 noches'}
        averageOfBars
        goal={activity.sleepGoalMin}
        scaleSteps={hoursSteps}
        format={duration}
        animate={animate && inOneRow}
        asOf={activity.asOf}
        compared={compare('sleepMin', undefined, duration)}
        notes={[
          sleepGoalNights.withData > 0 &&
            `${under} de ${sleepGoalNights.withData} ${sleepGoalNights.withData === 1 ? 'noche' : 'noches'} bajo la meta.`,
          ownGaps(sleep.gaps, 'Sin datos de sueño', 'noches'),
        ]}
      />
      <FitnessCard
        months={activity.fitnessMonthly}
        compared={comparison && comparisons && { ...comparisons, kind: comparison.kind, key: activity.period.key, asOf: activity.asOf }}
        className={rowClass}
      />
      <LastDaysCard days={activity.last14} className={rowClass} />
    </div>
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
  /** The figure of the card. Without it, the last average of the chart. */
  average?: number | null;
  /** Before, now and change, under the chart. */
  compared?: ReactNode;
  /** What the card says without a single day of data. */
  missing: string;
  /** The sentences under the chart. */
  notes: (string | false)[];
}

/** One metric of the period: its average, its chart and what to know about it. */
function DailyCard({ description, average, missing, notes, compared, ...chart }: DailyCardProps) {
  const { name, bars, averages, format, unit } = chart;
  const figure = average === undefined ? (averages.points.at(-1)?.value ?? null) : average;
  const known = hasData(bars);
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{name}</h2>
        </CardTitle>
        <CardDescription>{description}</CardDescription>
        <CardAction>
          {figure === null ? (
            <p className="text-sm text-muted-foreground">{known ? 'Sin promedio' : 'Sin datos'}</p>
          ) : (
            <p className="text-[22px] leading-tight font-semibold tabular-nums">
              <span>{format(figure)}</span>
              {unit && <span className="ml-0.5 text-sm font-normal text-muted-foreground">{unit}</span>}
            </p>
          )}
        </CardAction>
      </CardHeader>
      {known ? (
        <CardContent>
          <BarsWithAverage {...chart} />
          {compared}
          <p className="text-xs leading-normal text-muted-foreground">{notes.filter(Boolean).join(' ')}</p>
        </CardContent>
      ) : (
        <Empty>
          <EmptyDescription>{missing} en este periodo</EmptyDescription>
        </Empty>
      )}
    </Card>
  );
}

/** The same blocks and heights as the report, so nothing jumps when it arrives. */
function Loading() {
  return (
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
  );
}
