import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { cn } from 'cn';
import { getBody, type Body } from '@/api/body';
import { useFirstTime } from '@/charts/first-time';
import { isDrawn } from '@/charts/is-drawn';
import { WeeklyLine } from '@/charts/WeeklyLine';
import { CardFigure } from '@/components/CardFigure';
import { ComparisonFigures } from '@/components/ComparisonFigures';
import { HollowDotNote } from '@/components/HollowDotNote';
import { CompositionCard } from '@/components/CompositionCard';
import { LoadError } from '@/components/LoadError';
import { NoData } from '@/components/NoData';
import { PeriodBar } from '@/components/PeriodBar';
import { PeriodContent } from '@/components/PeriodContent';
import { ScaleLatestCard } from '@/components/ScaleLatestCard';
import { ScreenTitle } from '@/components/ScreenTitle';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Empty, EmptyDescription } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { comparedDates, spanOf } from '@/change';
import { formatRange, formatWeek } from '@/dates';
import { useKeepPeriod, usePeriod } from '@/hooks/use-period';
import { usePeriodData } from '@/hooks/use-period-data';
import { fitsTwoCharts } from '@/hooks/use-wide-screen';
import { oneDecimal } from '@/numbers';
import { apiQuery } from '@/period';

/** One column, or two from xl, where the title and the figure of a card fit in a line. */
const cardsClass = 'grid gap-4 lg:px-2 xl:grid-cols-2 xl:gap-5';

/** Cuerpo: weight, body fat and composition, by week or by day, in the period of the address, and the latest analysis of the scale. */
export function CuerpoScreen() {
  const [period, setPeriod] = usePeriod();
  const { state, retry } = usePeriodData(() => getBody(period), apiQuery(period));
  // Without any data the only step is Ajustes: there is no period to choose.
  const noData = state.kind === 'ready' && state.data.period.firstDay === null;

  return (
    <>
      <div className="flex flex-col gap-1.5 px-2 lg:mb-2">
        <ScreenTitle>Cuerpo</ScreenTitle>
        <p className="text-[13px] leading-normal text-muted-foreground">Tu peso, tu grasa y tu músculo</p>
      </div>
      {!noData && (
        <PeriodBar
          period={period}
          onChange={setPeriod}
          report="cuerpo"
          dates={state.kind === 'ready' ? comparedDates(state.data.comparison, state.data.asOf) : null}
          waiting={state.kind === 'ready' && state.waiting}
          days={state.kind === 'ready' && !state.waiting ? state.data.period.range : null}
        />
      )}
      {state.kind === 'loading' && <Loading />}
      {state.kind === 'error' && <LoadError title="No se pudo cargar tu peso, tu grasa y tu músculo" onRetry={retry} />}
      {state.kind === 'ready' && (
        <PeriodContent of={state}>
          {noData ? (
            <NoData
              description={`Tu peso y tu grasa aparecen aquí cuando ${
                state.data.period.unit === 'day' ? 'llega el primer pesaje' : 'termina la primera semana con pesajes'
              }.`}
            />
          ) : (
            <Report body={state.data} />
          )}
        </PeriodContent>
      )}
    </>
  );
}

function Report({ body: { period, weight, bodyFat, composition, scaleLatest, comparison, asOf, stages } }: { body: Body }) {
  const byDays = period.unit === 'day';
  const keep = useKeepPeriod();
  const animate = useFirstTime('cuerpo');
  // In one column only the first chart is on the screen on arrival; the other is already drawn.
  const [inOneRow] = useState(fitsTwoCharts);
  // The chart knows whether the last band has room for its name; the card says it after its sentence.
  const [stagesNote, setStagesNote] = useState<string | null>(null);
  return (
    <div className={cardsClass}>
      <WeeklyCard
        name="Peso"
        byDays={byDays}
        unit="kg"
        readings="pesajes"
        metric={weight}
        limit={weight.limitKg}
        band={weight.usualRange}
        stages={stages}
        onStagesNote={setStagesNote}
        animate={animate}
        compared={comparison && weight.comparison && <ComparisonFigures comparison={weight.comparison} kind={comparison.kind} asOf={asOf} format={oneDecimal.format} unit="kg" />}
      >
        {(weight.usualRange || stages.length > 0) && (
          <p>
            {[weight.usualRange && `La franja es donde estuviste la mitad de ${byDays ? 'los días' : 'las semanas'}.`, stages.length > 0 && 'Abajo, tus etapas.', stagesNote]
              .filter(Boolean)
              .join(' ')}
          </p>
        )}
        {weight.limitKg === null && (
          <Button asChild variant="link" className="self-start px-0">
            <Link to={keep('/ajustes')}>Pon tu límite de peso</Link>
          </Button>
        )}
      </WeeklyCard>
      <WeeklyCard
        name="Grasa"
        byDays={byDays}
        unit="%"
        readings="mediciones"
        metric={bodyFat}
        stageRow={stages.length > 0 ? 'side-by-side' : undefined}
        animate={animate && inOneRow}
        compared={
          comparison &&
          bodyFat.comparison && (
            <ComparisonFigures comparison={bodyFat.comparison} kind={comparison.kind} asOf={asOf} format={oneDecimal.format} unit="%" changeUnit="puntos" />
          )
        }
      >
        {/* With "Comparar" the figures already say how it changed. */}
        {!comparison && bodyFat.change && <p>{changeText(bodyFat.change)}</p>}
      </WeeklyCard>
      <CompositionCard
        composition={composition}
        byDays={byDays}
        stages={stages}
        comparisonKind={comparison?.kind ?? null}
        asOf={asOf}
        uploaded={scaleLatest !== null}
        muscleMassSince={scaleLatest?.muscleMassSince ?? null}
        animate={animate && inOneRow}
      />
      {scaleLatest && <ScaleLatestCard latest={scaleLatest} />}
    </div>
  );
}

type Metric = Pick<Body['weight'], 'latest' | 'average' | 'daysWithData' | 'series'>;

/** Whether a card has its chart. The latest week can be before the period. */
const hasChart = (metric: Metric) => metric.latest !== null && isDrawn(metric);

/** "0.6 puntos menos que hace 12 semanas.": words, not signs or colors. */
function changeText({ delta, ...span }: NonNullable<Body['bodyFat']['change']>): string {
  const change = delta === 0 ? 'Igual' : `${oneDecimal.format(Math.abs(delta))} puntos ${delta < 0 ? 'menos' : 'más'}`;
  return `${change} que hace ${spanOf(span)}.`;
}

interface WeeklyCardProps {
  name: string;
  unit: 'kg' | '%';
  /** Whether the period goes by days, and not by complete weeks. */
  byDays: boolean;
  readings: 'pesajes' | 'mediciones';
  metric: Metric;
  limit?: number | null;
  band?: Body['weight']['usualRange'];
  /** Only the weight draws the stages. */
  stages?: Body['stages'];
  stageRow?: 'side-by-side';
  onStagesNote?: (note: string | null) => void;
  animate: boolean;
  /** With "Comparar", before, now and change: they take the place of the average. */
  compared?: ReactNode;
  /** The sentences that only this metric has. */
  children?: ReactNode;
}

/** The dates and the figure of a card: the last week with data, or the whole period and its average by days. */
function headOf({ latest, average, series }: Metric, byDays: boolean): { dates: string | null; figure: number | null } {
  if (byDays) return { dates: series && formatRange(series.range.from, series.range.to), figure: average };
  return { dates: latest && `Semana del ${formatWeek(latest.weekStart)}`, figure: latest && latest.value };
}

/** What the average is of: "28 pesajes" or "1 medición" by days. The figure is already the headline. */
function readingsText(count: number, readings: 'pesajes' | 'mediciones'): string {
  if (count !== 1) return `${count} ${readings}`;
  return readings === 'pesajes' ? '1 pesaje' : '1 medición';
}

/** One metric of the period: its dates and figure, its line and what to know about it. */
function WeeklyCard({ metric, compared, children, ...chart }: WeeklyCardProps) {
  const { latest, average, daysWithData = 0, series } = metric;
  const { name, unit, byDays, readings } = chart;
  const { dates, figure } = headOf(metric, byDays);
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{name}</h2>
        </CardTitle>
        {dates && <CardDescription>{dates}</CardDescription>}
        <CardAction>
          {figure !== null ? (
            <CardFigure value={oneDecimal.format(figure)} unit={unit} />
          ) : (
            <p className="text-sm text-muted-foreground">Sin datos</p>
          )}
        </CardAction>
      </CardHeader>
      {latest && series && hasChart(metric) ? (
        <CardContent>
          <WeeklyLine series={series} {...chart} />
          {compared}
          {/* 2 px wider, so the longest sentence fits in one line of a 390 px phone. */}
          <div className="-mr-0.5 flex flex-col gap-1.5 text-[13px] leading-normal text-muted-foreground">
            {!compared && byDays && <p>Promedio de {readingsText(daysWithData, readings)}.</p>}
            {/* One week would repeat the big figure. */}
            {!compared && !byDays && average !== null && series.points.length > 1 && (
              <p>
                Promedio de las {series.points.length} semanas: {oneDecimal.format(average)} {unit}.
              </p>
            )}
            {children}
            {series.points.some(({ value, lowConfidence }) => value !== null && lowConfidence) && <HollowDotNote readings={readings} />}
          </div>
        </CardContent>
      ) : (
        <Empty>
          <EmptyDescription>
            {series ? `Sin ${readings} en este periodo` : 'Aún no hay una semana completa en este periodo'}
          </EmptyDescription>
        </Empty>
      )}
    </Card>
  );
}

/**
 * The same blocks and heights as the report, so nothing jumps when it arrives. `grid-cols-1` keeps the blocks
 * of a fixed width from making the column wider than the screen. The report does not have it: at 320 px it
 * would cut the table of "Último análisis".
 */
function Loading() {
  return (
    <div role="status">
      <span className="sr-only">Cargando tu peso, tu grasa y tu músculo…</span>
      <div aria-hidden="true" className={cn('grid-cols-1', cardsClass)}>
        {['Peso', 'Grasa'].map((name) => (
          <Card key={name}>
            <div className="flex h-10.75 items-start justify-between gap-4">
              <Skeleton className="h-10 w-52" />
              <Skeleton className="h-7 w-20" />
            </div>
            <CardContent>
              <Skeleton className="h-55.5" />
              <Skeleton className="h-11.25 w-3/4" />
            </CardContent>
          </Card>
        ))}
        {/* Composición: the headline, its two charts and their notes. */}
        <Card>
          <Skeleton className="h-10.75 w-52" />
          <CardContent>
            <Skeleton className="h-23" />
            <Skeleton className="h-46" />
            <Skeleton className="h-58" />
            <Skeleton className="h-11.25 w-3/4" />
          </CardContent>
        </Card>
        {/* Último análisis: the two lines of its title, its table and its note. */}
        <Card>
          <Skeleton className="h-10.75 w-52" />
          <CardContent>
            <Skeleton className="h-84" />
            <Skeleton className="h-11.25 w-3/4" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
