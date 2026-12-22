import { Link } from 'react-router';
import type { Body } from '@/api/body';
import { formatChange, withUnit } from '@/change';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatAgo, formatShortPastDay, inMexicoCity } from '@/dates';
import { useKeepPeriod } from '@/hooks/use-period';
import { SCALE_METRICS } from '@/scale-metrics';

type Latest = NonNullable<Body['scaleLatest']>;
type Metric = Latest['metrics'][number];

const headClass = 'h-auto px-0 py-2.5 align-top font-normal text-muted-foreground';
const figureHeadClass = `${headClass} pl-3 text-right whitespace-normal max-[374px]:pl-2`;
const figureClass = 'py-2 pr-0 pl-3 text-right max-[374px]:pl-2';

/** The latest value of each metric of the scale and its change. The period does not change it. */
export function ScaleLatestCard({ latest: { uploadedAt, lastMeasuredAt, behind, metrics }, now = new Date() }: { latest: Latest; now?: Date }) {
  const keep = useKeepPeriod();
  const today = inMexicoCity(now).day;
  const shortDay = (day: string) => formatShortPastDay(day, today);
  // Each metric has its own days: the head has the latest ones, and a row with others says its own.
  const day = metrics.flatMap((metric) => metric.day ?? []).sort().at(-1) ?? null;
  const previousDay = metrics.find((metric) => metric.day === day && metric.previousDay)?.previousDay ?? null;
  // Without a weigh-in about 30 days before there is nothing to compare: every change is null.
  const compared = metrics.some((metric) => metric.change !== null);

  const otherDays = (metric: Metric) =>
    [
      metric.day && metric.day !== day && `Pesaje del ${shortDay(metric.day)}`,
      metric.previousDay && metric.previousDay !== previousDay && `Cambio desde el ${shortDay(metric.previousDay)}`,
    ]
      .filter(Boolean)
      .join(' · ');

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Último análisis</h2>
        </CardTitle>
        <CardDescription>
          {[
            `Último pesaje: ${shortDay(inMexicoCity(new Date(lastMeasuredAt)).day)}`,
            uploadedAt && `Subido ${formatAgo(new Date(uploadedAt), now)}`,
          ]
            .filter(Boolean)
            .join(' · ')}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {behind && (
          <p className="-mt-2 flex flex-wrap items-center gap-x-1 text-[13px] text-muted-foreground">
            Pasaron más de 45 días.
            <Button asChild variant="link" className="h-11 px-0 text-[13px]">
              <Link to={keep('/ajustes')}>Sube un CSV nuevo</Link>
            </Button>
          </p>
        )}
        <div className="border-t border-border">
          <Table className="tabular-nums">
            <TableCaption className="sr-only">Último análisis de tu báscula</TableCaption>
            <TableHeader>
              <TableRow className="border-border hover:bg-transparent">
                <TableHead scope="col" className={headClass}>
                  De tu báscula
                </TableHead>
                <TableHead scope="col" className={figureHeadClass}>
                  {day ? shortDay(day) : 'Valor'}
                </TableHead>
                {compared && (
                  <TableHead scope="col" className={figureHeadClass}>
                    Cambio
                    {previousDay && <span className="block text-xs text-balance"> desde el {shortDay(previousDay)}</span>}
                  </TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {metrics.map((metric) => {
                const { name, format, unit, changeUnit } = SCALE_METRICS[metric.key];
                const days = otherDays(metric);
                return (
                  <TableRow key={metric.key} className="border-border hover:bg-transparent">
                    <TableHead scope="row" className="h-auto px-0 py-2 font-normal whitespace-normal">
                      {name}
                      {days && <span className="block text-xs text-balance text-muted-foreground">{days}</span>}
                    </TableHead>
                    {metric.value === null ? (
                      <TableCell colSpan={compared ? 2 : 1} className={`${figureClass} text-muted-foreground`}>
                        Sin datos
                      </TableCell>
                    ) : (
                      <>
                        <TableCell className={figureClass}>{withUnit(format(metric.value), unit)}</TableCell>
                        {compared && (
                          <TableCell className={`${figureClass} ${metric.change === null ? 'text-muted-foreground' : 'font-semibold'}`}>
                            {metric.change === null ? 'Sin datos' : formatChange(metric.change, format, changeUnit(metric.change))}
                          </TableCell>
                        )}
                      </>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
        <p className="text-[13px] leading-normal text-muted-foreground">
          {compared
            ? 'Cada cifra es tu primer pesaje antes de mediodía. El cambio es contra el pesaje más cercano a 30 días antes.'
            : 'Aún no hay un pesaje de hace unos 30 días para comparar.'}
        </p>
      </CardContent>
    </Card>
  );
}
