import { useId } from 'react';
import { cn } from 'cn';
import { Bar, ComposedChart, DefaultZIndexes, Line, ReferenceArea, ReferenceLine, XAxis, YAxis, ZIndexLayer } from 'recharts';
import type { Activity } from '@/api/activity';
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart';
import { addDays, formatDay, formatMonth, formatRange } from '@/dates';
import { axisDates, countScale, endLabelY, goalScale, placeBars } from './bars-geometry';
import { HatchPattern } from './HatchPattern';
import { gapsOf } from './horizon-geometry';
import { chartClass, haloClass, lineShape, lineStyle, Reading } from './line-parts';
import { useSize } from './use-size';

type PlacedBar = ReturnType<typeof placeBars<Activity['stepsBars'][number]>>[number] & { average: number | null };
/** A point of the average line, where its day is. */
type Point = { x: number; average: number | null };

const UNIT_NAMES = { week: ['semana', 'semanas'], day: ['día', 'días'], month: ['mes', 'meses'] } as const;
const DAY_MS = 86_400_000;
const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / DAY_MS;

const config = { value: { color: 'var(--series)' } } satisfies ChartConfig;
/** Above the plot, for the text at the end of the line; and under it, for the dates. */
const HEAD = 20;
const FOOT = 22;
/** The widest a character of the 12 px text gets. */
const CHARACTER = 6.8;

interface BarsWithAverageProps {
  /** What the chart is about, for its description. */
  name: string;
  bars: Activity['stepsBars'];
  /** The average of the 7 days that end on each day. */
  averages: Activity['stepsAvg7'];
  barName: string;
  averageName: string;
  /** Whether the average is of what the bars show. Then the bar of a week and its average are the same figure. */
  averageOfBars?: boolean;
  /** The text at the end of the average line. Without it there is no line. */
  lineLabel?: string;
  goal?: number;
  /** The round numbers the scale can use next to the goal. */
  scaleSteps?: number[];
  format: (value: number) => string;
  unit?: string;
  /** Whether the bars grow and the line is drawn. */
  animate?: boolean;
  /** The last complete day: a date of another year says its year. */
  asOf: string;
}

/**
 * Weekly bars, then daily bars, with the average of 7 days over them. The scale has its own column
 * at the left, so its text is never on a bar nor crossed by the line.
 */
export function BarsWithAverage({
  name, bars, averages, barName, averageName, averageOfBars = false, lineLabel, goal, scaleSteps, format, unit = '', animate = false, asOf,
}: BarsWithAverageProps) {
  const id = useId();
  const { ref, width, height } = useSize<HTMLDivElement>({ width: 326, height: 182 });

  // The line has one point per bar: the average that ends on its last day.
  const averageOf = new Map(averages.points.map(({ date, value }) => [date, value]));
  const withUnit = (value: number) => `${format(value)}${unit}`;
  const values = bars.flatMap(({ value }) => value ?? []);
  const lineValues = lineLabel ? bars.flatMap(({ to }) => averageOf.get(to) ?? []) : [];
  const max = Math.max(0, ...values, ...lineValues);
  const scale = goal === undefined ? countScale(max) : goalScale(goal, max, scaleSteps);

  const scaleTexts = scale.lines.map(format);
  const goalText = goal === undefined ? [] : ['Meta', format(goal)];
  const plotLeft = Math.ceil(Math.max(...[...scaleTexts, ...goalText].map((text) => text.length)) * CHARACTER) + 6;
  const plotBottom = height - FOOT;
  const y = (value: number) => plotBottom - (value / scale.top) * (plotBottom - HEAD);

  const data: PlacedBar[] = placeBars(bars, plotLeft, width).map((bar) => ({ ...bar, average: averageOf.get(bar.to) ?? null }));
  const gaps = gapsOf(data.map(({ value }) => value));
  const months = data[0].unit === 'month';
  // Over months the line keeps one point per week, counted back from the last day, where its day is.
  const line: Point[] = months ? weeklyPoints() : data;
  const last = lineLabel ? line.findLastIndex(({ average }) => average !== null) : -1;

  function weeklyPoints(): Point[] {
    const end = data[data.length - 1].to;
    const count = Math.floor(daysBetween(data[0].from, end) / 7) + 1;
    return Array.from({ length: count }, (_, i) => {
      const day = addDays(end, -7 * (count - 1 - i));
      const bar = data.find(({ from, to }) => from <= day && day <= to)!;
      const part = (daysBetween(bar.from, day) + 0.5) / (daysBetween(bar.from, bar.to) + 1);
      return { x: bar.left + part * (bar.right - bar.left), average: averageOf.get(day) ?? null };
    });
  }

  const [first, end] = [data[0].from, data[data.length - 1].to];
  // "9 semanas y 27 días", "7 días", "12 meses".
  const counts = (['week', 'day', 'month'] as const)
    .map((kind) => [kind, data.filter((bar) => bar.unit === kind).length] as const)
    .filter(([, count]) => count > 0)
    .map(([kind, count]) => `${count} ${UNIT_NAMES[kind][count === 1 ? 0 : 1]}`);
  const description = [
    `${name} del ${first === end ? formatDay(first) : formatRange(first, end)}: ${counts.join(' y ')}`,
    values.length > 0 && `Barras de ${withUnit(Math.min(...values))} a ${withUnit(Math.max(...values))}`,
    lineValues.length > 0 &&
      `${averageName}: de ${withUnit(Math.min(...lineValues))} a ${withUnit(Math.max(...lineValues))}, el último ${withUnit(lineValues[lineValues.length - 1])}`,
    goal !== undefined && `Meta: ${withUnit(goal)}`,
  ];

  function bar({ left, right, week, value }: PlacedBar, index: number) {
    if (value === null) return null;
    const space = week ? 2 : Math.min(2, (right - left) * 0.3);
    const top = y(value);
    return (
      <rect
        key={index}
        data-testid="bar"
        x={left + space / 2}
        y={top}
        width={right - left - space}
        height={plotBottom - top}
        rx={1.5}
        className={cn('fill-series/42', animate && 'origin-bottom [transform-box:fill-box] motion-safe:animate-grow')}
        style={animate ? { animationDelay: `${Math.round((200 * index) / (data.length - 1))}ms` } : undefined}
      />
    );
  }

  /**
   * Over months the points of the line are not the bars, so Recharts does not draw it: it would read
   * the bar of a tooltip from the line. It breaks where there is no average.
   */
  function weeklyLine() {
    const pieces: string[] = [];
    line.forEach(({ x, average }, i) => {
      if (average === null) return;
      const move = (line[i - 1]?.average ?? null) === null;
      pieces.push(`${move ? 'M' : 'L'}${x},${y(average)}`);
    });
    const d = pieces.join('');
    return (
      <g data-testid="weekly-line" clipPath={animate ? `url(#${id}draw)` : undefined}>
        <path d={d} fill="none" stroke="var(--card)" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
        <path d={d} fill="none" stroke="var(--color-value)" strokeWidth={lineStyle.strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      </g>
    );
  }

  /** The last average, which is the headline of the card, and one between two gaps, which has no line. */
  function dot({ x, average }: Point, index: number) {
    if (average === null) return null;
    const alone = (line[index - 1]?.average ?? null) === null && (line[index + 1]?.average ?? null) === null;
    if (index !== last && !alone) return null;
    return (
      <circle
        key={index}
        data-testid={index === last ? 'last' : 'alone'}
        cx={x}
        cy={y(average)}
        r={index === last ? 5 : 3.5}
        strokeWidth={2}
        className={cn('fill-series stroke-card', animate && 'motion-safe:animate-appear')}
      />
    );
  }

  function endLabel() {
    if (!lineLabel || last < 0) return null;
    const labelWidth = lineLabel.length * CHARACTER;
    const end = Math.min(width, Math.max(line[last].x + 5, plotLeft + labelWidth));
    const covered = (x: number) => x > end - labelWidth - 4 && x < end;
    const marks = [
      ...data.filter(({ left, right }) => covered(left) || covered(right)).flatMap(({ value }) => (value === null ? [] : [y(value)])),
      ...line.filter(({ x }) => covered(x)).flatMap(({ average }) => (average === null ? [] : [y(average)])),
    ];
    const lines = [...scale.lines, ...(goal === undefined ? [] : [goal])].map(y);
    return (
      <text
        x={end}
        y={endLabelY([...marks, y(line[last].average!) - 3], lines)}
        textAnchor="end"
        className={cn('fill-link', haloClass, animate && 'motion-safe:animate-appear')}
      >
        {lineLabel}
      </text>
    );
  }

  return (
    <div ref={ref} className="relative h-45.5 xl:h-50">
      <ChartContainer
        config={config}
        initialDimension={{ width, height }}
        className={chartClass}
      >
        <ComposedChart
          data={data}
          margin={{ top: HEAD, right: 0, bottom: FOOT, left: plotLeft }}
          role="img"
          aria-label={`${description.filter(Boolean).join('. ')}.`}
        >
          <defs>
            <HatchPattern id={`${id}hatch`} />
            {animate && (
              <clipPath id={`${id}draw`}>
                <rect width={width} height={height} className="motion-safe:animate-draw-average" />
              </clipPath>
            )}
          </defs>
          {/* The horizontal axis is in pixels: weeks and days do not have the same width. */}
          <XAxis hide dataKey="x" type="number" domain={[plotLeft, width]} />
          <YAxis hide type="number" domain={[0, scale.top]} />
          <ChartTooltip
            filterNull={false}
            isAnimationActive={false}
            content={
              <ChartTooltipContent
                labelFormatter={(_, items) => {
                  const { from, to, unit } = items[0].payload as PlacedBar;
                  return unit === 'month' ? formatMonth(from, true) : unit === 'week' ? formatRange(from, to) : formatDay(from);
                }}
                formatter={(_value, _name, item) => {
                  const { week, value, average } = item.payload as PlacedBar;
                  return (
                    <dl className="grid w-full gap-1">
                      {!(week && averageOfBars) && <Reading name={barName} text={value === null ? null : withUnit(value)} />}
                      <Reading name={lineLabel ?? 'Promedio'} text={average === null ? null : withUnit(average)} />
                    </dl>
                  );
                }}
              />
            }
          />
          {gaps.map(({ from, to }) => (
            <ReferenceArea key={from} x1={data[from].left} x2={data[to].right} y1={0} y2={scale.top} fill={`url(#${id}hatch)`} fillOpacity={1} />
          ))}
          {/* Recharts makes its own bars and dots again when the size changes, and they would move again. It only reads these. */}
          <Bar dataKey="value" name="value" shape={() => null} isAnimationActive={false} />
          <ZIndexLayer zIndex={DefaultZIndexes.bar}>{data.map(bar)}</ZIndexLayer>
          <ReferenceLine y={0} stroke="var(--border)" />
          {scale.lines.map((value) => (
            <ReferenceLine key={value} y={value} stroke="var(--border)" />
          ))}
          {goal !== undefined && <ReferenceLine y={goal} stroke="var(--muted-foreground)" />}
          {lineLabel && months && <ZIndexLayer zIndex={DefaultZIndexes.line}>{weeklyLine()}</ZIndexLayer>}
          {lineLabel && !months && (
            <Line
              {...lineStyle}
              dataKey="average"
              tooltipType="none"
              stroke="var(--color-value)"
              activeDot={{ r: 4, className: 'fill-series stroke-card', strokeWidth: 2 }}
              shape={lineShape(animate ? `${id}draw` : undefined)}
            />
          )}
          {lineLabel && <ZIndexLayer zIndex={DefaultZIndexes.scatter}>{line.map(dot)}</ZIndexLayer>}
          <ZIndexLayer zIndex={DefaultZIndexes.label}>
            {scale.lines.map((value, i) => (
              <text key={value} x={0} y={y(value) + 4} className="fill-muted-foreground tabular-nums">
                {scaleTexts[i]}
              </text>
            ))}
            {goal !== undefined &&
              goalText.map((text, i) => (
                <text key={text} x={0} y={y(goal) + (i === 0 ? -3 : 11)} className="fill-foreground tabular-nums">
                  {text}
                </text>
              ))}
            {axisDates(data, asOf, width - plotLeft).map(({ index, text, place }) => (
              <text
                key={index}
                x={place === 'start' ? data[index].left : place === 'end' ? data[index].right : data[index].x}
                y={height - 6}
                textAnchor={place}
                className="fill-muted-foreground"
              >
                {text}
              </text>
            ))}
            {endLabel()}
          </ZIndexLayer>
        </ComposedChart>
      </ChartContainer>
    </div>
  );
}
