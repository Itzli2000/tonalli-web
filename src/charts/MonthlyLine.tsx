import { useId } from 'react';
import {
  DefaultZIndexes, Line, LineChart, ReferenceArea, XAxis, YAxis, ZIndexLayer, type DotItemDotProps,
} from 'recharts';
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart';
import { formatMonth, formatShortMonth } from '@/dates';
import { gapsOf } from './horizon-geometry';
import { HatchPattern } from './HatchPattern';
import { useSize } from './use-size';

export interface MonthValue {
  /** "2026-01" */
  month: string;
  value: number | null;
}

const config = { value: { color: 'var(--series)' } } satisfies ChartConfig;
/** Under the plot, for the months. */
const FOOT = 22;
/** Above and under the line, so its strokes and its dot fit in the plot. */
const PAD = 6;
/** One of every three months has its name, and the last one. */
const NAMED = 3;

interface MonthlyLineProps {
  /** What the chart is about, for its description. */
  name: string;
  /** At least one has a value. */
  months: MonthValue[];
  /** A value with its unit. */
  format: (value: number) => string;
}

/** A small line with one point per month. It has no scale: the figures are next to it. */
export function MonthlyLine({ name, months, format }: MonthlyLineProps) {
  const id = useId();
  const { ref, width, height } = useSize<HTMLDivElement>({ width: 326, height: 64 });

  const data = months.map((month, index) => ({ ...month, index }));
  const end = data.length - 1;
  const last = data.findLastIndex(({ value }) => value !== null);
  const step = (width - 2 * PAD) / end;
  const x = (index: number) => PAD + index * step;
  const edges = [-PAD / step, end + PAD / step];

  const values = data.flatMap(({ value }) => value ?? []);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const plot = height - FOOT;
  // Without changes the line goes through the middle.
  const room = max === min ? 1 : ((max - min) * PAD) / (plot - 2 * PAD);
  const domain = [min - room, max + room];

  const missing = data.filter(({ value }) => value === null).map(({ month }) => formatMonth(month, true));
  const description = [
    `${name} por mes, de ${formatMonth(data[0].month, true)} a ${formatMonth(data[end].month, true)}`,
    `De ${format(min)} a ${format(max)}, el último ${format(data[last].value!)} en ${formatMonth(data[last].month, true)}`,
    missing.length > 0 && `Sin datos: ${missing.join(', ')}`,
  ];

  /** The last month with data, and one between two gaps, which has no line. */
  function dot({ cx, cy, index }: DotItemDotProps) {
    if (data[index].value === null) return null;
    const alone = (data[index - 1]?.value ?? null) === null && (data[index + 1]?.value ?? null) === null;
    if (index !== last && !alone) return null;
    return (
      <circle
        key={index}
        data-testid={index === last ? 'last' : 'alone'}
        cx={cx}
        cy={cy}
        r={index === last ? 5 : 3.5}
        strokeWidth={2}
        className="fill-series stroke-card"
      />
    );
  }

  return (
    <div ref={ref} className="relative h-16">
      <ChartContainer
        config={config}
        initialDimension={{ width, height }}
        // Recharts makes its layers focusable, so a tap would outline them. Only the chart itself takes the focus.
        className="absolute inset-0 aspect-auto [&_.recharts-surface]:overflow-visible [&_g]:outline-hidden"
      >
        <LineChart
          data={data}
          margin={{ top: 0, right: 0, bottom: FOOT, left: 0 }}
          role="img"
          aria-label={`${description.filter(Boolean).join('. ')}.`}
        >
          <defs>
            <HatchPattern id={`${id}hatch`} />
          </defs>
          <XAxis hide dataKey="index" type="number" domain={edges} />
          <YAxis hide type="number" domain={domain} />
          <ChartTooltip
            filterNull={false}
            isAnimationActive={false}
            content={
              <ChartTooltipContent
                labelFormatter={(_, [item]) => formatMonth((item.payload as MonthValue).month, true)}
                formatter={(value) => (
                  <span className="font-medium tabular-nums">{typeof value === 'number' ? format(value) : 'Sin datos'}</span>
                )}
              />
            }
          />
          {gapsOf(data.map(({ value }) => value)).map(({ from, to }) => (
            <ReferenceArea
              key={from}
              x1={Math.max(from - 0.5, edges[0])}
              x2={Math.min(to + 0.5, edges[1])}
              fill={`url(#${id}hatch)`}
              fillOpacity={1}
            />
          ))}
          <Line
            dataKey="value"
            type="linear"
            stroke="var(--color-value)"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            dot={dot}
            activeDot={{ r: 4, className: 'fill-series stroke-card', strokeWidth: 2 }}
            isAnimationActive={false}
          />
          <ZIndexLayer zIndex={DefaultZIndexes.label}>
            {data
              .filter(({ index }) => index === end || (index % NAMED === 0 && index < end - 1))
              .map(({ index, month }) => (
                <text
                  key={month}
                  x={x(index)}
                  y={height - 5}
                  textAnchor={index === 0 ? 'start' : index === end ? 'end' : 'middle'}
                  className="fill-muted-foreground"
                >
                  {formatShortMonth(month)}
                </text>
              ))}
          </ZIndexLayer>
        </LineChart>
      </ChartContainer>
    </div>
  );
}
