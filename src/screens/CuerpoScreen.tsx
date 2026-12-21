import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { getBody, type Body } from '@/api/body';
import { useFirstTime } from '@/charts/first-time';
import { WeeklyLine } from '@/charts/WeeklyLine';
import { ScreenTitle } from '@/components/ScreenTitle';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Empty, EmptyDescription } from '@/components/ui/empty';
import { formatWeek } from '@/dates';
import { oneDecimal } from '@/numbers';

/** Cuerpo: the weight of the last 13 complete weeks. */
export function CuerpoScreen() {
  const [body, setBody] = useState<Body | null>(null);

  useEffect(() => {
    let active = true;
    getBody()
      .then((answer) => active && setBody(answer))
      // The error state comes with the rest of the states, before the screen has a link.
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      <div className="flex flex-col gap-1.5 px-2 lg:mb-2">
        <ScreenTitle>Cuerpo</ScreenTitle>
        <p className="text-[13px] leading-normal text-muted-foreground">Tu peso, semana a semana</p>
      </div>
      {body && <Report body={body} />}
    </>
  );
}

function Report({ body: { weight } }: { body: Body }) {
  const animate = useFirstTime('cuerpo');
  return (
    <div className="grid gap-4 lg:px-2 xl:grid-cols-2 xl:gap-5">
      <WeeklyCard name="Peso" unit="kg" readings="pesajes" metric={weight} limit={weight.limitKg} band={weight.usualRange} animate={animate}>
        {weight.usualRange && <p>La franja es donde estuviste la mitad de las semanas.</p>}
        {weight.limitKg === null && (
          <Button asChild variant="link" className="self-start px-0">
            <Link to="/ajustes">Pon tu límite de peso</Link>
          </Button>
        )}
      </WeeklyCard>
    </div>
  );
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
  const weeks = series.points.length;
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{name}</h2>
        </CardTitle>
        {latest && <CardDescription>Semana del {formatWeek(latest.weekStart)}</CardDescription>}
        <CardAction>
          {latest ? (
            <p className="text-[22px] leading-tight font-semibold tabular-nums">
              {oneDecimal.format(latest.value)}
              <span className="text-sm font-normal text-muted-foreground"> {unit}</span>
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">Sin datos</p>
          )}
        </CardAction>
      </CardHeader>
      {latest ? (
        <CardContent>
          <WeeklyLine series={series} {...chart} />
          {/* 2 px wider, so the longest sentence fits in one line of a 390 px phone. */}
          <div className="-mr-0.5 flex flex-col gap-1.5 text-[13px] leading-normal text-muted-foreground">
            {average !== null && (
              <p>
                Promedio de las {weeks} semanas: {oneDecimal.format(average)} {unit}.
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
            Sin {readings} en estas {weeks} semanas
          </EmptyDescription>
        </Empty>
      )}
    </Card>
  );
}
