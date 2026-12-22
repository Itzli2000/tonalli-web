import type { ReactNode } from 'react';
import { cn } from 'cn';
import type { Report } from '@/api/report';
import { formatChange, NOTHING_TO_COMPARE, withUnit } from '@/change';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatShortPastRange } from '@/dates';
import { REPORT_GROUPS, REPORT_METRICS, type ReportKey } from '@/report-metrics';
import { SkeletonText } from './SkeletonText';

type Metric = Report['metrics'][number];
type Range = Report['before']['range'];

/** What a row writes. Without figures it says that there is nothing to compare. */
interface RowContent {
  name: ReactNode;
  figures: { before: ReactNode; now: ReactNode; change: ReactNode } | null;
}

const sameRange = (a: Range, b: Range) => a?.from === b?.from && a?.to === b?.to;

/** The 13 metrics of the report, one card per group: now is large, before is quiet and the change is a badge. */
export function ReportCards({ report }: { report: Report }) {
  const metrics = new Map(report.metrics.map((metric) => [metric.key, metric]));
  return <Cards title={(group) => group} row={(key) => metricRow(metrics.get(key)!, report)} />;
}

/**
 * The same cards with bars in place of the texts, so little moves when the report arrives: a row
 * without data, or a text that wraps, can still change the height of its card.
 */
export function ReportCardsLoading() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-4">
      <Cards
        title={(group) => <SkeletonText text={group} />}
        row={(key) => ({
          name: <SkeletonText text={REPORT_METRICS[key].name} />,
          figures: { before: <SkeletonText text="Antes 00.0 kg" />, now: <SkeletonText text="00.0" />, change: <SkeletonText text="+0.0 kg" /> },
        })}
      />
    </div>
  );
}

function metricRow(metric: Metric, report: Report): RowContent {
  const { name, format, unit, changeUnit = unit } = REPORT_METRICS[metric.key];
  const { before, now, change } = metric;
  const ok = metric.status === 'ok' && before !== null && now !== null && change !== null;
  return {
    name: <>{name}<OtherWeeks metric={metric} report={report} /></>,
    figures: ok
      ? {
          // The word is for the eye: a screen reader already has the header of the column. A browser that
          // can't give CSS content an alternative text keeps the word, and reads it too.
          before: <span className="before:content-['Antes_'] supports-[content:'a'/'b']:before:content-['Antes_'/'']">{withUnit(format(before), unit)}</span>,
          now: <>{format(now)}{unit && <span className="text-sm font-normal text-muted-foreground"> {unit}</span>}</>,
          change: formatChange(change, format, changeUnit),
        }
      : null,
  };
}

/** A row of first against last week can use other weeks than the line above the cards: it says them. */
function OtherWeeks({ metric, report }: { metric: Metric; report: Report }) {
  const { beforeRange, nowRange } = metric;
  if (report.kind !== 'first_last' || !beforeRange || !nowRange) return null;
  if (sameRange(beforeRange, report.before.range) && sameRange(nowRange, report.now.range)) return null;
  return (
    <span className="block text-xs leading-normal text-muted-foreground">
      <span className="inline-block">{formatShortPastRange(beforeRange, report.asOf)}</span>{' '}
      <span className="inline-block">contra {formatShortPastRange(nowRange, report.asOf)}</span>
    </span>
  );
}

function Cards({ title, row }: { title: (group: string) => ReactNode; row: (key: ReportKey) => RowContent }) {
  const [body, ...others] = REPORT_GROUPS;
  const card = ({ name, keys }: (typeof REPORT_GROUPS)[number], wide = false) => (
    <Card key={name} className="xl:p-6">
      <CardHeader>
        <CardTitle>
          <h2>{title(name)}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <GroupTable name={name} wide={wide}>
          {keys.map((key) => <MetricRow key={key} wide={wide} {...row(key)} />)}
        </GroupTable>
      </CardContent>
    </Card>
  );
  return (
    <>
      {card(body, true)}
      <div className="grid gap-4 lg:grid-cols-3 xl:gap-6">{others.map((group) => card(group))}</div>
    </>
  );
}

/** The roles are written, so a table that is drawn as a grid is still read as a table. */
function GroupTable({ name, wide, children }: { name: string; wide: boolean; children: ReactNode }) {
  return (
    <Table role="table" className="block tabular-nums">
      <TableCaption className="sr-only">{name}: antes, ahora y cambio de cada dato</TableCaption>
      <TableHeader role="rowgroup" className="sr-only">
        <TableRow role="row">
          {['Dato', 'Antes', 'Ahora', 'Cambio'].map((header) => (
            <TableHead key={header} role="columnheader" scope="col">{header}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody role="rowgroup" className={cn('block', wide && 'lg:grid lg:grid-cols-5')}>{children}</TableBody>
    </Table>
  );
}

/** Name and before at the left, now and the change at the right. */
const rowClass = 'grid grid-cols-[1fr_auto] items-start gap-x-3 gap-y-1 border-0 border-t! border-border py-3 last:pb-0 hover:bg-transparent';
/** On a wide screen each metric of the first card is a column. They share their lines, so the figures stay level. */
const wideRowClass =
  'lg:row-span-4 lg:grid-cols-1 lg:grid-rows-subgrid lg:justify-items-start lg:gap-y-1.5 lg:border-t-0! lg:border-l! lg:px-5 lg:py-0 lg:first:border-l-0! lg:first:pl-0 lg:last:pr-0';
const cellClass = 'block p-0 whitespace-normal';

function MetricRow({ name, figures, wide }: RowContent & { wide: boolean }) {
  return (
    <TableRow role="row" className={cn(rowClass, wide && wideRowClass)}>
      <TableHead
        role="rowheader"
        scope="row"
        className={cn(cellClass, 'h-auto text-[15px] leading-normal font-normal', !figures && 'col-span-2', wide && 'lg:col-span-1')}
      >
        {name}
      </TableHead>
      {figures ? (
        <>
          <TableCell role="cell" className={cn(cellClass, 'col-start-1 row-start-2 self-center text-[13px] leading-normal text-muted-foreground', wide && 'lg:row-start-3')}>
            {figures.before}
          </TableCell>
          <TableCell
            role="cell"
            className={cn(cellClass, 'col-start-2 row-start-1 text-right text-[22px] leading-tight font-semibold whitespace-nowrap', wide && 'lg:col-start-1 lg:row-start-2 lg:text-left lg:text-[26px]')}
          >
            {figures.now}
          </TableCell>
          <TableCell role="cell" className={cn(cellClass, 'col-start-2 row-start-2 text-right', wide && 'lg:col-start-1 lg:row-start-4 lg:text-left')}>
            <Badge variant="secondary" className="px-2.5 text-[13px] font-semibold">{figures.change}</Badge>
          </TableCell>
        </>
      ) : (
        <TableCell role="cell" colSpan={3} className={cn(cellClass, 'col-span-2 text-[13px] leading-normal text-muted-foreground', wide && 'lg:col-span-1 lg:row-span-3 lg:pt-1')}>
          {NOTHING_TO_COMPARE}
        </TableCell>
      )}
    </TableRow>
  );
}
