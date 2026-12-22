import { cn } from 'cn';
import type { Report } from '@/api/report';
import { formatChange, NOTHING_TO_COMPARE, withUnit } from '@/change';
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatShortPastRange } from '@/dates';
import { REPORT_GROUPS, REPORT_METRICS } from '@/report-metrics';

type Range = Report['before']['range'];

const sameRange = (a: Range, b: Range) => a?.from === b?.from && a?.to === b?.to;

/*
 * Under 375 px a row is a grid: its name takes a whole line and its three figures go under it. The
 * roles are written, so a table that is drawn as a grid is still read as a table.
 */
const rowClass = 'border-border hover:bg-transparent max-[374px]:grid max-[374px]:grid-cols-3';
const figureClass = 'py-2.5 pr-0 pl-3 text-right whitespace-nowrap max-[374px]:pt-0 max-[374px]:pl-0 max-[374px]:text-left';
const changeClass = 'font-semibold max-[374px]:text-right';

/** The 13 metrics of the report in their four groups, with before, now and change. */
export function ReportTable({ report, caption }: { report: Report; caption: string }) {
  const metrics = new Map(report.metrics.map((metric) => [metric.key, metric]));
  return (
    <Table role="table" className="text-sm tabular-nums">
      <TableCaption className="sr-only">{caption}</TableCaption>
      <TableHeader role="rowgroup">
        <TableRow role="row" className={rowClass}>
          <TableCell role="cell" className="p-0 max-[374px]:hidden" />
          {['Antes', 'Ahora', 'Cambio'].map((name) => (
            <TableHead
              key={name}
              role="columnheader"
              scope="col"
              className={cn('h-auto py-2 pr-0 pl-3 text-right font-normal text-muted-foreground max-[374px]:pl-0 max-[374px]:text-left', name === 'Cambio' && 'max-[374px]:text-right')}
            >
              {name}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      {REPORT_GROUPS.map((group) => (
        <TableBody key={group.name} role="rowgroup">
          <TableRow role="row" className={cn(rowClass, 'border-b')}>
            <TableHead role="rowheader" scope="rowgroup" colSpan={4} className="h-auto px-0 pt-5 pb-2 font-semibold text-foreground max-[374px]:col-span-3">
              {group.name}
            </TableHead>
          </TableRow>
          {group.keys.map((key) => {
            const metric = metrics.get(key)!;
            const { name, format, unit, changeUnit = unit } = REPORT_METRICS[key];
            // A row of first against last week can use other weeks than the line above: it says them.
            const otherWeeks =
              report.kind === 'first_last' &&
              metric.beforeRange &&
              metric.nowRange &&
              !(sameRange(metric.beforeRange, report.before.range) && sameRange(metric.nowRange, report.now.range)) &&
              `${formatShortPastRange(metric.beforeRange, report.asOf)} contra ${formatShortPastRange(metric.nowRange, report.asOf)}`;
            const ok = metric.status === 'ok' && metric.before !== null && metric.now !== null && metric.change !== null;
            return (
              <TableRow key={key} role="row" className={rowClass}>
                <TableHead role="rowheader" scope="row" className="h-auto px-0 py-2.5 font-normal whitespace-normal max-[374px]:col-span-3 max-[374px]:pb-1">
                  {name}
                  {otherWeeks && <span className="block text-xs text-muted-foreground">{otherWeeks}</span>}
                </TableHead>
                {ok ? (
                  <>
                    <TableCell role="cell" className={figureClass}>{withUnit(format(metric.before!), unit)}</TableCell>
                    <TableCell role="cell" className={figureClass}>{withUnit(format(metric.now!), unit)}</TableCell>
                    <TableCell role="cell" className={cn(figureClass, changeClass)}>{formatChange(metric.change!, format, changeUnit)}</TableCell>
                  </>
                ) : (
                  <TableCell role="cell" colSpan={3} className={cn(figureClass, 'text-muted-foreground max-[374px]:col-span-3')}>
                    {NOTHING_TO_COMPARE}
                  </TableCell>
                )}
              </TableRow>
            );
          })}
        </TableBody>
      ))}
    </Table>
  );
}
