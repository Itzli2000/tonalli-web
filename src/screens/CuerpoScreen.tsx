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
import { PeriodBar } from '@/components/PeriodBar';
import { PeriodContent } from '@/components/PeriodContent';
import { ScaleLatestCard } from '@/components/ScaleLatestCard';
import { ScreenTitle } from '@/components/ScreenTitle';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { comparedDates } from '@/change';
import { formatWeek } from '@/dates';
import { useKeepPeriod, usePeriod } from '@/hooks/use-period';
import { usePeriodData } from '@/hooks/use-period-data';
import { fitsTwoCharts } from '@/hooks/use-wide-screen';
import { oneDecimal } from '@/numbers';
import { apiQuery } from '@/period';

/** One column, or two from xl, where the title and the figure of a card fit in a line. */
const cardsClass = 'grid gap-4 lg:px-2 xl:grid-cols-2 xl:gap-5';

/** Cuerpo: weight, body fat and composition, week by week, in the period of the address, and the latest analysis of the scale. */
export function CuerpoScreen() {
  const [period, setPeriod] = usePeriod();
  const { state, retry } = usePeriodData(() => getBody(period), apiQuery(period));
  // Without any data the only step is Ajustes: there is no period to choose.
  const noData = state.kind === 'ready' && state.data.period.firstDay === null;

  return (
    <>
      <div className="flex flex-col gap-1.5 px-2 lg:mb-2">
        <ScreenTitle>Cuerpo</ScreenTitle>
        <p className="text-[13px] leading-normal text-muted-foreground">Tu peso, tu grasa y tu músculo, semana a semana</p>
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
      {state.kind === 'error' && (
        <Empty role="alert">
          <EmptyHeader>
            <EmptyTitle>No se pudo cargar tu peso, tu grasa y tu músculo</EmptyTitle>
          </EmptyHeader>
          <EmptyContent>
            <Button onClick={retry}>Reintentar</Button>
          </EmptyContent>
        </Empty>
      )}
      {state.kind === 'ready' && <PeriodContent of={state}>{noData ? <NoData /> : <Report body={state.data} />}</PeriodContent>}
    </>
  );
}

function NoData() {
  const keep = useKeepPeriod();
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>Aún no hay datos</EmptyTitle>
        <EmptyDescription>Tu peso y tu grasa aparecen aquí cuando termina la primera semana con pesajes.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button asChild variant="outline">
          <Link to={keep('/ajustes')}>Ir a Ajustes</Link>
        </Button>
      </EmptyContent>
    </Empty>
  );
}

function Report({ body: { weight, bodyFat, composition, scaleLatest, comparison, asOf, stages } }: { body: Body }) {
  const keep = useKeepPeriod();
  const animate = useFirstTime('cuerpo');
  // In one column only the first chart is on the screen on arrival; the other is already drawn.
  const [inOneRow] = useState(fitsTwoCharts);
  // The chart knows whether the last band has room for its name; the card says it after its sentence.
  const [stagesNote, setStagesNote] = useState<string | null>(null);
  // In 7 d one note explains the grey weeks: in the first card that draws them.
  const greyNote = <p>{GREY_WEEKS}</p>;
  const notedInWeight = hasChart(weight) && weight.context !== null;
  const notedInFat = !notedInWeight && hasChart(bodyFat) && bodyFat.context !== null;
  return (
    <div className={cardsClass}>
      <WeeklyCard
        name="Peso"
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
            {[weight.usualRange && 'La franja es donde estuviste la mitad de las semanas.', stages.length > 0 && 'Abajo, tus etapas.', stagesNote]
              .filter(Boolean)
              .join(' ')}
          </p>
        )}
        {notedInWeight && greyNote}
        {weight.limitKg === null && (
          <Button asChild variant="link" className="self-start px-0">
            <Link to={keep('/ajustes')}>Pon tu límite de peso</Link>
          </Button>
        )}
      </WeeklyCard>
      <WeeklyCard
        name="Grasa"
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
        {notedInFat && greyNote}
      </WeeklyCard>
      <CompositionCard
        composition={composition}
        stages={stages}
        comparisonKind={comparison?.kind ?? null}
        asOf={asOf}
        uploaded={scaleLatest !== null}
        muscleMassSince={scaleLatest?.muscleMassSince ?? null}
        animate={animate && inOneRow}
      >
        {!notedInWeight && !notedInFat && [composition.fatMass, composition.muscleMass].some(hasGreyPoints) && greyNote}
      </CompositionCard>
      {scaleLatest && <ScaleLatestCard latest={scaleLatest} />}
    </div>
  );
}

const GREY_WEEKS = 'Una semana es un solo punto. Las cuatro anteriores van en gris para dar contexto.';

type Metric = Pick<Body['weight'], 'latest' | 'average' | 'series' | 'context'>;

/** Whether a card has its chart. The latest week can be before the period. */
const hasChart = (metric: Metric) => metric.latest !== null && isDrawn(metric);

/** Whether the chart of a mass is there and has a week before the period to draw in grey. */
const hasGreyPoints = ({ series, context }: Body['composition']['fatMass']) =>
  isDrawn({ series }) && context !== null && context.points.some(({ value }) => value !== null);

/** "0.6 puntos menos que hace 12 semanas.": words, not signs or colors. */
function changeText({ delta, weeks }: NonNullable<Body['bodyFat']['change']>): string {
  const change = delta === 0 ? 'Igual' : `${oneDecimal.format(Math.abs(delta))} puntos ${delta < 0 ? 'menos' : 'más'}`;
  return `${change} que hace ${weeks} ${weeks === 1 ? 'semana' : 'semanas'}.`;
}

interface WeeklyCardProps {
  name: string;
  unit: 'kg' | '%';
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

/** One metric of the period: the last week with data, its line and what to know about it. */
function WeeklyCard({ metric, compared, children, ...chart }: WeeklyCardProps) {
  const { latest, average, series, context } = metric;
  const { name, unit, readings } = chart;
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{name}</h2>
        </CardTitle>
        {latest && <CardDescription>Semana del {formatWeek(latest.weekStart)}</CardDescription>}
        <CardAction>
          {latest ? (
            <CardFigure value={oneDecimal.format(latest.value)} unit={unit} />
          ) : (
            <p className="text-sm text-muted-foreground">Sin datos</p>
          )}
        </CardAction>
      </CardHeader>
      {latest && series && hasChart(metric) ? (
        <CardContent>
          <WeeklyLine series={series} context={context} {...chart} />
          {compared}
          {/* 2 px wider, so the longest sentence fits in one line of a 390 px phone. */}
          <div className="-mr-0.5 flex flex-col gap-1.5 text-[13px] leading-normal text-muted-foreground">
            {/* One week would repeat the big figure. */}
            {!compared && average !== null && series.points.length > 1 && (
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
 * would cut the table of the scale, and in Chromium 145 the lines of the charts were lost after a resize.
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
