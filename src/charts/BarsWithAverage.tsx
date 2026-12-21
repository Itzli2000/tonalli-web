import { useId } from 'react';
import { cn } from 'cn';
import {
  Bar, ComposedChart, Curve, DefaultZIndexes, Line, ReferenceArea, ReferenceLine, XAxis, YAxis, ZIndexLayer,
  type CurveProps,
} from 'recharts';
import type { Activity } from '@/api/activity';
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart';
import { formatDay, formatRange, formatShortDay } from '@/dates';
import { countScale, endLabelY, goalScale, placeBars } from './bars-geometry';
import { HatchPattern } from './HatchPattern';
import { gapsOf } from './horizon-geometry';
import { useSize } from './use-size';

type PlacedBar = ReturnType<typeof placeBars<Activity['stepsBars'][number]>>[number] & { average: number | null };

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
}

/**
 * Weekly bars, then daily bars, with the average of 7 days over them. The scale has its own column
 * at the left, so its text is never on a bar nor crossed by the line.
 */
export function BarsWithAverage({
  name, bars, averages, barName, averageName, averageOfBars = false, lineLabel, goal, scaleSteps, format, unit = '', animate = false,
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
  const firstDay = data.find(({ week }) => !week);
  const last = lineLabel ? data.findLastIndex(({ average }) => average !== null) : -1;

  const description = [
    `${name} del ${formatDay(data[0].from)} al ${formatDay(data[data.length - 1].to)}: ${data.filter(({ week }) => week).length} semanas y ${data.filter(({ week }) => !week).length} días`,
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

  /** The last average, which is the headline of the card, and one between two gaps, which has no line. */
  function dot({ x, average }: PlacedBar, index: number) {
    if (average === null) return null;
    const alone = (data[index - 1]?.average ?? null) === null && (data[index + 1]?.average ?? null) === null;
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
    const end = Math.min(width, Math.max(data[last].x + 5, plotLeft + labelWidth));
    const covered = data.filter(({ left, right }) => right > end - labelWidth - 4 && left < end);
    const marks = covered.flatMap(({ value, average }) => [
      ...(value === null ? [] : [y(value)]),
      ...(average === null ? [] : [y(average)]),
    ]);
    const lines = [...scale.lines, ...(goal === undefined ? [] : [goal])].map(y);
    return (
      <text
        x={end}
        y={endLabelY([...marks, y(data[last].average!) - 3], lines)}
        textAnchor="end"
        className={cn('fill-link stroke-card stroke-4 [paint-order:stroke]', animate && 'motion-safe:animate-appear')}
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
        // Recharts makes its layers focusable, so a tap would outline them. Only the chart itself takes the focus.
        // The last dot is wider than its bar, so it needs a little of the padding of the card.
        className={cn(
          'absolute inset-0 aspect-auto [&_.recharts-surface]:overflow-visible [&_g]:outline-hidden',
          // The guide of shadcn has the color of the borders, which is lost over the bars.
          '[&_.recharts-curve.recharts-tooltip-cursor]:stroke-muted-foreground',
        )}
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
                labelFormatter={(_, [item]) => {
                  const { from, to, week } = item.payload as PlacedBar;
                  return week ? formatRange(from, to) : formatDay(from);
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
          {lineLabel && (
            <Line
              dataKey="average"
              type="linear"
              tooltipType="none"
              stroke="var(--color-value)"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              dot={false}
              activeDot={{ r: 4, className: 'fill-series stroke-card', strokeWidth: 2 }}
              isAnimationActive={false}
              shape={(curve: CurveProps) => (
                // Line sets its own clipPath, so ours goes on a group. The wider curve separates the line from the bars.
                <g clipPath={animate ? `url(#${id}draw)` : undefined}>
                  <Curve {...curve} className="" stroke="var(--card)" strokeWidth={6} />
                  <Curve {...curve} />
                </g>
              )}
            />
          )}
          {lineLabel && <ZIndexLayer zIndex={DefaultZIndexes.scatter}>{data.map(dot)}</ZIndexLayer>}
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
            <text x={plotLeft} y={height - 6} className="fill-muted-foreground">
              {formatShortDay(data[0].from)}
            </text>
            {firstDay && (
              <text x={firstDay.left} y={height - 6} className="fill-muted-foreground">
                {formatShortDay(firstDay.from)}
              </text>
            )}
            <text x={width} y={height - 6} textAnchor="end" className="fill-muted-foreground">
              {formatShortDay(data[data.length - 1].to)}
            </text>
            {endLabel()}
          </ZIndexLayer>
        </ComposedChart>
      </ChartContainer>
    </div>
  );
}

/** One figure of the bar that is being read. */
function Reading({ name, text }: { name: string; text: string | null }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted-foreground">{name}</dt>
      <dd className="font-medium tabular-nums">{text ?? 'Sin datos'}</dd>
    </div>
  );
}
