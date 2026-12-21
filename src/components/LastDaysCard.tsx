import { useId, useLayoutEffect, useRef, useState } from 'react';
import { cn } from 'cn';
import type { Activity } from '@/api/activity';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Empty, EmptyDescription } from '@/components/ui/empty';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatShortDay } from '@/dates';
import { hasDayData, isWithoutWatch } from '@/last-days';
import { duration, whole } from '@/numbers';

type Day = Activity['last14'][number];

interface Column {
  key: Exclude<keyof Day, 'day'>;
  name: string;
  format: (value: number) => string;
}

const WATCH_COLUMNS: Column[] = [
  { key: 'activeKcal', name: 'Activas', format: whole.format },
  { key: 'basalKcal', name: 'Basal', format: whole.format },
  { key: 'totalKcal', name: 'Total', format: whole.format },
  { key: 'steps', name: 'Pasos', format: whole.format },
  { key: 'exerciseMin', name: 'Ejercicio', format: (minutes) => `${minutes} min` },
];
const SLEEP: Column = { key: 'sleepMin', name: 'Sueño', format: duration };
const COLUMNS = [...WATCH_COLUMNS, SLEEP];

/** The day stays in place while the other columns pass under it. */
const dayClass = 'sticky left-0 z-1 w-16 min-w-16 bg-card pl-0';
/** While some column is under the day, a fade next to it, so its figures do not look cut. */
const dayFadeClass =
  "after:absolute after:inset-y-0 after:left-full after:w-5 after:bg-linear-to-r after:from-card after:to-transparent after:content-['']";

/** The last 14 days in a table, newest first. When it does not fit, it scrolls inside its card. */
export function LastDaysCard({ days, className }: { days: Day[]; className?: string }) {
  const titleId = useId();
  const { ref, measure, overflows, moreLeft, moreRight } = useSidewaysScroll();
  const stickyClass = cn(dayClass, moreLeft && dayFadeClass);

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>
          <h2 id={titleId}>Últimos 14 días</h2>
        </CardTitle>
      </CardHeader>
      {days.some(hasDayData) ? (
        // Below lg the table goes up to the edge of the card, where the fade shows that it continues.
        <div className="relative -mr-4 lg:mr-0">
          <div
            ref={ref}
            onScroll={measure}
            // Safari does not let the keyboard reach something that scrolls, so it is a stop of its own.
            {...(overflows && { role: 'region', tabIndex: 0, 'aria-labelledby': titleId })}
            className={cn(
              'overflow-x-auto rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
              // This box scrolls instead of the one inside Table, which cannot take a name nor the focus.
              '*:data-[slot=table-container]:overflow-visible',
            )}
          >
            <Table aria-labelledby={titleId} className="tabular-nums">
              <TableHeader>
                <TableRow className="border-border hover:bg-transparent">
                  <TableHead scope="col" className={stickyClass}>
                    Día
                  </TableHead>
                  {COLUMNS.map(({ key, name }) => (
                    <TableHead key={key} scope="col" className="text-right last:pr-4">
                      {name}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {days.toReversed().map((day) => (
                  <TableRow key={day.day} className="border-muted hover:bg-transparent">
                    <TableHead scope="row" className={cn(stickyClass, 'h-auto font-normal')}>
                      {formatShortDay(day.day)}
                    </TableHead>
                    {isWithoutWatch(day) ? (
                      <>
                        <TableCell colSpan={day.sleepMin === null ? COLUMNS.length : WATCH_COLUMNS.length}>
                          <span className="sticky left-18 z-2 text-muted-foreground">Sin datos del reloj</span>
                        </TableCell>
                        {day.sleepMin !== null && <Value day={day} column={SLEEP} />}
                      </>
                    ) : (
                      COLUMNS.map((column) => <Value key={column.key} day={day} column={column} />)
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {moreRight && (
            <div
              data-testid="more"
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 z-3 w-12 rounded-r-box bg-linear-to-l from-card to-transparent"
            />
          )}
        </div>
      ) : (
        <Empty>
          <EmptyDescription>Sin datos en estos {days.length} días</EmptyDescription>
        </Empty>
      )}
    </Card>
  );
}

function Value({ day, column: { key, format } }: { day: Day; column: Column }) {
  const value = day[key];
  return (
    <TableCell className={cn('text-right last:pr-4', value === null && 'text-muted-foreground')}>
      {value === null ? 'Sin datos' : format(value)}
    </TableCell>
  );
}

/** Whether a box is wider inside than outside, and at which sides something is hidden now. */
function useSidewaysScroll() {
  const ref = useRef<HTMLDivElement>(null);
  const [overflows, setOverflows] = useState(false);
  const [moreLeft, setMoreLeft] = useState(false);
  const [moreRight, setMoreRight] = useState(false);

  function measure() {
    const box = ref.current;
    if (!box) return;
    const hidden = box.scrollWidth - box.clientWidth;
    setOverflows(hidden > 1);
    // Browsers round the position, so an end can be a fraction of a pixel away.
    setMoreLeft(box.scrollLeft > 1);
    setMoreRight(hidden - box.scrollLeft > 1);
  }

  useLayoutEffect(() => {
    measure();
    // jsdom has no ResizeObserver.
    if (!ref.current || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(ref.current);
    // The fonts change the width of the table and not the one of its box.
    for (const inside of ref.current.querySelectorAll('table')) observer.observe(inside);
    return () => observer.disconnect();
  }, []);

  return { ref, measure, overflows, moreLeft, moreRight };
}
