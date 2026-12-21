import { Fragment, useId } from 'react';
import { cn } from 'cn';
import { BarChart, DefaultZIndexes, XAxis, ZIndexLayer } from 'recharts';
import type { Training } from '@/api/training';
import { ChartContainer, type ChartConfig } from '@/components/ui/chart';
import { formatMonth, formatShortMonth } from '@/dates';
import { HatchPattern } from './HatchPattern';
import { gapsOf } from './horizon-geometry';
import { useSize } from './use-size';

/** From top to bottom. */
const ROWS = [
  { key: 'strength', name: 'Fuerza' },
  { key: 'cardio', name: 'Cardio' },
  { key: 'other', name: 'Otro' },
] as const;

const config = { count: { color: 'var(--series)' } } satisfies ChartConfig;
/** The sizes of the approved images, in pixels: the years, the months, the names, a row and its bars. */
const YEARS = 18;
const HEAD = 24;
const NAMES = 64;
const ROW = 64;
/** A name above its row takes a line of its own (B2). */
const NAME_LINE = 28;
/** Between the bars of a row and the name of the next one. */
const ROW_GAP = 12;
/** Room for the count over the tallest bar of a row. */
const COUNT_LINE = 26;
const HIGHEST = 40;
const WIDEST = 36;
const SPACE = 8;
/** The narrowest month that still fits its count next to the names. */
const NARROWEST = 28;

/** Whether the names go above their rows, so the months have the whole width: 12 months on a phone. */
export const namesAbove = (width: number, count: number) => (width - NAMES) / count < NARROWEST;

const yearOf = (month: string) => month.slice(0, 4);

/** The name over a month. Under 24 px a month the names do not fit: then one in two, always with the last one. */
export const monthName = (month: string, index: number, end: number, step: number) =>
  step < 24 && (end - index) % 2 === 1 ? '' : formatShortMonth(month);

interface MonthlyCountsProps {
  /** Oldest first. The last one is the current month. */
  months: Training['months'];
  /** Whether the bars grow. */
  animate?: boolean;
}

/** Workouts per month in three rows of bars that share one scale, with each count over its bar. */
export function MonthlyCounts({ months, animate = false }: MonthlyCountsProps) {
  const id = useId();
  const above = (width: number) => namesAbove(width, months.length);
  // Two years say each year over its first month: "Todo" in June goes from July to June.
  const top = yearOf(months[0].month) === yearOf(months[months.length - 1].month) ? 0 : YEARS;
  const highest = Math.max(1, ...months.flatMap((month) => ROWS.map(({ key }) => month[key] ?? 0)));
  /** The tallest bar of each row. */
  const tallest = ROWS.map(({ key }) => (Math.max(0, ...months.map((month) => month[key] ?? 0)) / highest) * HIGHEST);
  // Next to the names every row is as tall. Above them, a row is as tall as its name, counts and bars (B2).
  const rowHeights = (width: number) => (above(width) ? tallest.map((bars) => ROW_GAP + NAME_LINE + COUNT_LINE + bars) : tallest.map(() => ROW));
  const heightOf = (width: number) => top + HEAD + rowHeights(width).reduce((sum, row) => sum + row, 0);
  const { ref, width } = useSize<HTMLDivElement>({ width: 326, height: heightOf(326) });
  const names = above(width) ? 0 : NAMES;
  const rows = rowHeights(width);
  const height = heightOf(width);
  const rowTop = (index: number) => top + HEAD + rows.slice(0, index).reduce((sum, row) => sum + row, 0);
  const baseOf = (index: number) => rowTop(index + 1);
  const rowsHeight = height - top - HEAD;

  const end = months.length - 1;
  const step = (width - names) / months.length;
  const barWidth = Math.min(WIDEST, step - SPACE);
  const gaps = gapsOf(months.map(({ total }) => total));

  const description = [
    `Entrenos por mes, de ${formatMonth(months[0].month, true)} a ${formatMonth(months[end].month, true)}`,
    ...ROWS.map(({ key, name }) => `${name}: ${months.map((month) => `${formatMonth(month.month)} ${month[key] ?? 'sin datos'}`).join(', ')}`),
  ];

  /** The count of a month and its bar, which a 0 does not have. */
  function bar({ key }: (typeof ROWS)[number], rowIndex: number, index: number) {
    const count = months[index][key];
    if (count === null) return null;
    const x = names + (index + 0.5) * step;
    const barHeight = (count / highest) * HIGHEST;
    const barTop = baseOf(rowIndex) - barHeight;
    return (
      <Fragment key={`${key}${index}`}>
        {count > 0 && (
          <rect
            data-testid="bar"
            data-row={key}
            x={x - barWidth / 2}
            y={barTop}
            width={barWidth}
            height={barHeight}
            rx={2}
            className={cn(
              index === end ? 'fill-series' : 'fill-series/42',
              animate && 'origin-bottom [transform-box:fill-box] motion-safe:animate-grow',
            )}
            style={animate ? { animationDelay: `${Math.round((200 * index) / end)}ms` } : undefined}
          />
        )}
        <text x={x} y={barTop - 7} textAnchor="middle" className="fill-muted-foreground tabular-nums">
          {count}
        </text>
      </Fragment>
    );
  }

  return (
    <div ref={ref} className="relative" style={{ height }}>
      <ChartContainer
        config={config}
        initialDimension={{ width, height }}
        // Recharts makes its layers focusable, so a tap would outline them.
        className="absolute inset-0 aspect-auto [&_g]:outline-hidden"
      >
        <BarChart
          data={months}
          margin={{ top, right: 0, bottom: 0, left: names }}
          role="img"
          aria-label={`${description.join('. ')}.`}
        >
          <defs>
            <HatchPattern id={`${id}hatch`} />
          </defs>
          <XAxis
            dataKey="month"
            orientation="top"
            height={HEAD}
            axisLine={false}
            tickLine={false}
            interval={0}
            tickFormatter={(month: string, index: number) => monthName(month, index, end, step)}
            tick={{ fill: 'var(--muted-foreground)' }}
          />
          {/* Recharts makes its own bars again when the size changes, and they would grow again. */}
          <ZIndexLayer zIndex={DefaultZIndexes.bar}>
            {gaps.map(({ from, to }) => (
              <rect
                key={from}
                data-testid="gap"
                x={names + from * step}
                y={top + HEAD}
                width={(to - from + 1) * step}
                height={rowsHeight}
                fill={`url(#${id}hatch)`}
              />
            ))}
            {ROWS.map((row, i) => months.map((_, index) => bar(row, i, index)))}
          </ZIndexLayer>
          <ZIndexLayer zIndex={DefaultZIndexes.label}>
            {ROWS.map(({ key, name }, i) => (
              <text key={key} x={0} y={above(width) ? rowTop(i) + ROW_GAP + 18 : baseOf(i) - 9} className="fill-foreground text-sm">
                {name}
              </text>
            ))}
            {top > 0 &&
              months.map(({ month }, index) =>
                index === 0 || month.endsWith('-01') ? (
                  <text key={month} x={names + index * step + 2} y={12} className="fill-muted-foreground">
                    {yearOf(month)}
                  </text>
                ) : null,
              )}
            {gaps.map(({ from, to }) => (
              // Two lines, because one does not fit in a month of a phone.
              <text key={from} y={top + HEAD + rowsHeight / 2} textAnchor="middle" className="fill-muted-foreground stroke-card stroke-4 [paint-order:stroke]">
                <tspan x={names + ((from + to + 1) / 2) * step} dy={-2}>Sin</tspan>
                <tspan x={names + ((from + to + 1) / 2) * step} dy={16}>datos</tspan>
              </text>
            ))}
          </ZIndexLayer>
        </BarChart>
      </ChartContainer>
    </div>
  );
}
