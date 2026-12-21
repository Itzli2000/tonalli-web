import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { getBody, type Body } from '@/api/body';
import { useFirstTime } from '@/charts/first-time';
import { WeeklyLine } from '@/charts/WeeklyLine';
import { CardFigure } from '@/components/CardFigure';
import { ScreenTitle } from '@/components/ScreenTitle';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { formatWeek } from '@/dates';
import { useKeepPeriod } from '@/hooks/use-period';
import { fitsTwoCharts } from '@/hooks/use-wide-screen';
import { oneDecimal } from '@/numbers';

type State = { kind: 'loading' } | { kind: 'unavailable' } | { kind: 'ready'; body: Body };

/** One column, or two from xl, where the title and the figure of a card fit in a line. */
const cardsClass = 'grid gap-4 lg:px-2 xl:grid-cols-2 xl:gap-5';

/** Cuerpo: weight and body fat of the last 13 complete weeks. */
export function CuerpoScreen() {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    getBody()
      .then((body) => active && setState({ kind: 'ready', body }))
      .catch(() => active && setState({ kind: 'unavailable' }));
    return () => {
      active = false;
    };
  }, [attempt]);

  function retry() {
    setState({ kind: 'loading' });
    setAttempt((n) => n + 1);
  }

  return (
    <>
      <div className="flex flex-col gap-1.5 px-2 lg:mb-2">
        <ScreenTitle>Cuerpo</ScreenTitle>
        <p className="text-[13px] leading-normal text-muted-foreground">Tu peso y tu grasa, semana a semana</p>
      </div>
      {state.kind === 'loading' && <Loading />}
      {state.kind === 'unavailable' && (
        <Empty role="alert">
          <EmptyHeader>
            <EmptyTitle>No se pudo cargar tu peso y tu grasa</EmptyTitle>
          </EmptyHeader>
          <EmptyContent>
            <Button onClick={retry}>Reintentar</Button>
          </EmptyContent>
        </Empty>
      )}
      {state.kind === 'ready' && (state.body.weight.latest || state.body.bodyFat.latest ? <Report body={state.body} /> : <NoData />)}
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

function Report({ body: { weight, bodyFat } }: { body: Body }) {
  const keep = useKeepPeriod();
  const animate = useFirstTime('cuerpo');
  // In one column only the first chart is on the screen on arrival; the other is already drawn.
  const [inOneRow] = useState(fitsTwoCharts);
  return (
    <div className={cardsClass}>
      <WeeklyCard name="Peso" unit="kg" readings="pesajes" metric={weight} limit={weight.limitKg} band={weight.usualRange} animate={animate}>
        {weight.usualRange && <p>La franja es donde estuviste la mitad de las semanas.</p>}
        {weight.limitKg === null && (
          <Button asChild variant="link" className="self-start px-0">
            <Link to={keep('/ajustes')}>Pon tu límite de peso</Link>
          </Button>
        )}
      </WeeklyCard>
      <WeeklyCard name="Grasa" unit="%" readings="mediciones" metric={bodyFat} animate={animate && inOneRow}>
        {bodyFat.change && <p>{changeText(bodyFat.change)}</p>}
      </WeeklyCard>
    </div>
  );
}

/** "0.6 puntos menos que hace 12 semanas.": words, not signs or colors. */
function changeText({ delta, weeks }: NonNullable<Body['bodyFat']['change']>): string {
  const change = delta === 0 ? 'Igual' : `${oneDecimal.format(Math.abs(delta))} puntos ${delta < 0 ? 'menos' : 'más'}`;
  return `${change} que hace ${weeks} ${weeks === 1 ? 'semana' : 'semanas'}.`;
}

interface WeeklyCardProps {
  name: string;
  unit: 'kg' | '%';
  readings: 'pesajes' | 'mediciones';
  metric: Pick<Body['weight'], 'latest' | 'average' | 'series'>;
  limit?: number | null;
  band?: Body['weight']['usualRange'];
  animate: boolean;
  /** The sentences that only this metric has. */
  children?: ReactNode;
}

/** One metric of the 13 weeks: the last week with data, its line and what to know about it. */
function WeeklyCard({ metric: { latest, average, series }, children, ...chart }: WeeklyCardProps) {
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
      {latest && series ? (
        <CardContent>
          <WeeklyLine series={series} {...chart} />
          {/* 2 px wider, so the longest sentence fits in one line of a 390 px phone. */}
          <div className="-mr-0.5 flex flex-col gap-1.5 text-[13px] leading-normal text-muted-foreground">
            {average !== null && (
              <p>
                Promedio de las {series.points.length} semanas: {oneDecimal.format(average)} {unit}.
              </p>
            )}
            {children}
            {series.points.some(({ value, lowConfidence }) => value !== null && lowConfidence) && (
              <p className="flex items-center gap-2">
                <svg aria-hidden="true" width={10} height={10} className="shrink-0">
                  <circle cx={5} cy={5} r={4} strokeWidth={2} className="fill-card stroke-series" />
                </svg>
                Semana con menos de 3 {readings}.
              </p>
            )}
          </div>
        </CardContent>
      ) : (
        <Empty>
          <EmptyDescription>
            {/* Without a complete week in the period there are no weeks to count. */}
            {series ? `Sin ${readings} en estas ${series.points.length} semanas` : 'Aún no hay una semana completa en este periodo'}
          </EmptyDescription>
        </Empty>
      )}
    </Card>
  );
}

/** The same blocks and heights as the report, so nothing jumps when it arrives. */
function Loading() {
  return (
    <div role="status">
      <span className="sr-only">Cargando tu peso y tu grasa…</span>
      <div aria-hidden="true" className={cardsClass}>
        {['Peso', 'Grasa'].map((name) => (
          <Card key={name}>
            <div className="flex h-10.75 items-start justify-between">
              <Skeleton className="h-10 w-52" />
              <Skeleton className="h-7 w-20" />
            </div>
            <CardContent>
              <Skeleton className="h-55.5" />
              <Skeleton className="h-11.25 w-3/4" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
