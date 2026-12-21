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
/** The sizes of the approved image, in pixels: the months, the names, a row and its bars. */
const HEAD = 24;
const NAMES = 64;
const ROW = 64;
const HIGHEST = 40;
const WIDEST = 36;
const SPACE = 8;
const HEIGHT = HEAD + ROWS.length * ROW;
const baseOf = (row: number) => HEAD + (row + 1) * ROW;

interface MonthlyCountsProps {
  /** Oldest first. The last one is the current month. */
  months: Training['months'];
  /** Whether the bars grow. */
  animate?: boolean;
}

/** Workouts per month in three rows of bars that share one scale, with each count over its bar. */
export function MonthlyCounts({ months, animate = false }: MonthlyCountsProps) {
  const id = useId();
  const { ref, width } = useSize<HTMLDivElement>({ width: 326, height: HEIGHT });

  const highest = Math.max(1, ...months.flatMap((month) => ROWS.map(({ key }) => month[key] ?? 0)));
  const end = months.length - 1;
  const step = (width - NAMES) / months.length;
  const barWidth = Math.min(WIDEST, step - SPACE);
  const gaps = gapsOf(months.map(({ total }) => total));

  const description = [
    `Entrenos por mes, de ${formatMonth(months[0].month, true)} a ${formatMonth(months[end].month, true)}`,
    ...ROWS.map(({ key, name }) => `${name}: ${months.map((month) => `${formatMonth(month.month)} ${month[key] ?? 'sin datos'}`).join(', ')}`),
  ];

  /** The count of a month and its bar, which a 0 does not have. */
  function bar({ key }: (typeof ROWS)[number], row: number, index: number) {
    const count = months[index][key];
    if (count === null) return null;
    const x = NAMES + (index + 0.5) * step;
    const height = (count / highest) * HIGHEST;
    const top = baseOf(row) - height;
    return (
      <Fragment key={`${key}${index}`}>
        {count > 0 && (
          <rect
            data-testid="bar"
            data-row={key}
            x={x - barWidth / 2}
            y={top}
            width={barWidth}
            height={height}
            rx={2}
            className={cn(
              index === end ? 'fill-series' : 'fill-series/42',
              animate && 'origin-bottom [transform-box:fill-box] motion-safe:animate-grow',
            )}
            style={animate ? { animationDelay: `${Math.round((200 * index) / end)}ms` } : undefined}
          />
        )}
        <text x={x} y={top - 7} textAnchor="middle" className="fill-muted-foreground tabular-nums">
          {count}
        </text>
      </Fragment>
    );
  }

  return (
    <div ref={ref} className="relative" style={{ height: HEIGHT }}>
      <ChartContainer
        config={config}
        initialDimension={{ width, height: HEIGHT }}
        // Recharts makes its layers focusable, so a tap would outline them.
        className="absolute inset-0 aspect-auto [&_g]:outline-hidden"
      >
        <BarChart
          data={months}
          margin={{ top: 0, right: 0, bottom: 0, left: NAMES }}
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
            tickFormatter={formatShortMonth}
            tick={{ fill: 'var(--muted-foreground)' }}
          />
          {/* Recharts makes its own bars again when the size changes, and they would grow again. */}
          <ZIndexLayer zIndex={DefaultZIndexes.bar}>
            {gaps.map(({ from, to }) => (
              <rect
                key={from}
                data-testid="gap"
                x={NAMES + from * step}
                y={HEAD}
                width={(to - from + 1) * step}
                height={ROWS.length * ROW}
                fill={`url(#${id}hatch)`}
              />
            ))}
            {ROWS.map((row, i) => months.map((_, index) => bar(row, i, index)))}
          </ZIndexLayer>
          <ZIndexLayer zIndex={DefaultZIndexes.label}>
            {ROWS.map(({ key, name }, i) => (
              <text key={key} x={0} y={baseOf(i) - 9} className="fill-foreground text-sm">
                {name}
              </text>
            ))}
            {gaps.map(({ from, to }) => (
              // Two lines, because one does not fit in a month of a phone.
              <text key={from} y={HEAD + 1.5 * ROW} textAnchor="middle" className="fill-muted-foreground stroke-card stroke-4 [paint-order:stroke]">
                <tspan x={NAMES + ((from + to + 1) / 2) * step} dy={-2}>Sin</tspan>
                <tspan x={NAMES + ((from + to + 1) / 2) * step} dy={16}>datos</tspan>
              </text>
            ))}
          </ZIndexLayer>
        </BarChart>
      </ChartContainer>
    </div>
  );
}
