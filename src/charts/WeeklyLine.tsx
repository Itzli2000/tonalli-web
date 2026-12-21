import { useId } from 'react';
import { cn, type ClassValue } from 'cn';
import {
  Curve, DefaultZIndexes, Line, LineChart, ReferenceArea, ReferenceLine, XAxis, YAxis, ZIndexLayer,
  type ActiveDotProps, type CurveProps,
} from 'recharts';
import type { Body } from '@/api/body';
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart';
import { addDays, formatDay, formatRange, formatShortDay, formatWeek } from '@/dates';
import { oneDecimal, upToTwo } from '@/numbers';
import { HatchPattern } from './HatchPattern';
import { gapsOf } from './horizon-geometry';
import { useSize } from './use-size';
import { CHARACTER, lineScale, placeLabel, type Label } from './weekly-line-geometry';

type Week = Body['weight']['series']['points'][number] & { week: number };

const config = { value: { color: 'var(--series)' } } satisfies ChartConfig;
/** Above the plot, for a text over the highest week; and under it, for the dates. */
const HEAD = 20;
const FOOT = 22;
/** From the sides of the plot to the first and to the last week. */
const INSET_LEFT = 6;
const INSET_RIGHT = 12;
/** One of every four weeks has its date. */
const NAMED = 4;
const BAND_LABEL = 'Donde sueles estar';
/** Text that can have the band, the hatching or a line of the scale behind it. */
const haloClass = 'stroke-card stroke-4 [paint-order:stroke]';

/** Hollow when the average of the week comes from few readings. */
const dotClass = ({ lowConfidence }: Week) => (lowConfidence ? 'fill-card stroke-series' : 'fill-series stroke-card');

interface WeeklyLineProps {
  /** What the chart is about, for its description. */
  name: string;
  unit: 'kg' | '%';
  /** What each day adds to its week. */
  readings: 'pesajes' | 'mediciones';
  /** At least one week has a value. */
  series: Body['weight']['series'];
  limit?: number | null;
  /** Where the middle half of the weeks is. */
  band?: Body['weight']['usualRange'];
  /** Whether it is drawn from left to right. */
  animate?: boolean;
}

/** One point per week with a scale at the left, which does not start at 0. */
export function WeeklyLine({ name, unit, readings, series, limit = null, band = null, animate = false }: WeeklyLineProps) {
  const id = useId();
  const { ref, width, height } = useSize<HTMLDivElement>({ width: 326, height: 222 });
  const appear = animate && 'motion-safe:animate-appear-point';

  const weeks: Week[] = series.points.map((point, week) => ({ ...point, week }));
  const values = weeks.map(({ value }) => value);
  const known = values.filter((value) => value !== null);
  const last = values.findLastIndex((value) => value !== null);
  const latest = known[known.length - 1];

  const scale = lineScale(known, limit);
  // The kilos go without their unit, which is in the figure of the card. A percentage always has it.
  const scaleTexts = scale.lines.map((line) => upToTwo.format(line) + (unit === '%' ? ' %' : ''));
  const plotLeft = Math.ceil(Math.max(...scaleTexts.map((text) => text.length)) * CHARACTER) + 8;
  const plotBottom = height - FOOT;
  const weekWidth = (width - INSET_RIGHT - plotLeft - INSET_LEFT) / Math.max(weeks.length - 1, 1);
  const x = (week: number) => plotLeft + INSET_LEFT + week * weekWidth;
  const y = (value: number) => plotBottom - ((value - scale.bottom) / (scale.top - scale.bottom)) * (plotBottom - HEAD);
  const edges = [-INSET_LEFT / weekWidth, weeks.length - 1 + INSET_RIGHT / weekWidth];
  // A narrow band grows up to this height, or the line would hide it.
  const bandRoom = band ? Math.max(0, (scale.top - scale.bottom) / 15 - (band.high - band.low)) / 2 : 0;

  const missing = `Sin ${readings}`;
  const fewReadings = `menos de 3 ${readings}`;
  const gaps = gapsOf(values);
  const low = weeks.filter(({ value, lowConfidence }) => value !== null && lowConfidence);
  const withUnit = (value: number) => `${oneDecimal.format(value)} ${unit}`;
  const limitText = limit !== null && `${upToTwo.format(limit)} ${unit}`;
  const aboveLimit = limit !== null && latest > limit && `${withUnit(latest - limit)} arriba del límite`;

  const description = [
    `${name} por semana, del ${formatDay(series.range.from)} al ${formatDay(series.range.to)}`,
    `De ${withUnit(known[0])} a ${withUnit(latest)}`,
    limitText && `Límite: ${limitText}${aboveLimit ? `, ${aboveLimit}` : ''}`,
    band && `${BAND_LABEL}: de ${withUnit(band.low)} a ${withUnit(band.high)}`,
    gaps.length > 0 && `${missing}: ${gaps.map(({ from, to }) => formatRange(weeks[from].date, addDays(weeks[to].date, 6))).join(', ')}`,
    low.length > 0 && `Semanas con ${fewReadings}: ${low.map(({ date }) => formatWeek(date)).join(', ')}`,
  ];

  /** The last week, those with few readings and a week between two gaps, which has no line. */
  function dot({ week: index, value, lowConfidence }: Week) {
    if (value === null) return null;
    const alone = (values[index - 1] ?? null) === null && (values[index + 1] ?? null) === null;
    const kind = index === last ? 'last' : lowConfidence ? 'low-confidence' : alone ? 'alone' : null;
    return (
      kind && (
        <circle
          key={index}
          data-testid={kind}
          cx={x(index)}
          cy={y(value)}
          r={lowConfidence ? 4 : 5}
          strokeWidth={2}
          className={cn(dotClass(weeks[index]), appear)}
        />
      )
    );
  }

  /** The names of the gaps, at the bottom, where the line never goes. One that would touch the previous one is left out. */
  function gapLabels() {
    const room = missing.length * CHARACTER;
    let end = 0;
    return gaps.map(({ from, to }) => {
      const middle = Math.min(Math.max(x((from + to) / 2), plotLeft + room / 2), width - room / 2);
      if (middle - room / 2 < end) return null;
      end = middle + room / 2;
      return (
        <text key={from} x={middle} y={plotBottom - 8} textAnchor="middle" className={cn('fill-muted-foreground', haloClass)}>
          {missing}
        </text>
      );
    });
  }

  /** The texts about the limit and the band, each one where neither the line nor another text crosses it. */
  function labels() {
    const taken = weeks.map(({ week, value }) => (value === null ? null : { x: x(week), y: y(value) }));
    const latestWeeks = taken.filter((point) => point && aboveLimit && point.x > width - aboveLimit.length * CHARACTER - 8);
    const start = (baseline: number): Label => ({ x: plotLeft + INSET_LEFT, y: baseline, textAnchor: 'start' });
    const end = (baseline: number): Label => ({ x: width, y: baseline, textAnchor: 'end' });

    function put(text: string, places: Label[], className: ClassValue) {
      const place = placeLabel(text, places, taken);
      const left = place.textAnchor === 'start' ? place.x : place.x - text.length * CHARACTER;
      taken.push(null, { x: left, y: place.y - 4 }, { x: left + text.length * CHARACTER, y: place.y - 4 });
      return (
        <text key={text} {...place} className={cn(haloClass, className)}>
          {text}
        </text>
      );
    }

    const texts = [];
    if (aboveLimit) {
      const highest = Math.min(...latestWeeks.map((point) => point!.y));
      texts.push(put(aboveLimit, [end(highest - 12)], ['fill-foreground font-semibold', appear]));
    }
    if (limit !== null) {
      const [over, under] = [y(limit) - 8, y(limit) + 17];
      texts.push(put(`Límite ${limitText}`, [start(over), start(under), end(over), end(under)], 'fill-limit font-semibold'));
      taken.push(null, { x: plotLeft, y: y(limit) }, { x: width, y: y(limit) });
    }
    if (band) {
      const [over, under] = [y(band.high) - 8, y(band.low) + 16];
      texts.push(put(BAND_LABEL, [end(under), start(under), end(over), start(over)], 'fill-link'));
    }
    return texts;
  }

  return (
    <div ref={ref} className="relative h-55.5">
      <ChartContainer
        config={config}
        initialDimension={{ width, height }}
        // Recharts makes its layers focusable, so a tap would outline them. Only the chart itself takes the focus.
        className="absolute inset-0 aspect-auto [&_.recharts-curve.recharts-tooltip-cursor]:stroke-muted-foreground [&_.recharts-surface]:overflow-visible [&_g]:outline-hidden"
      >
        <LineChart
          data={weeks}
          margin={{ top: HEAD, right: 0, bottom: FOOT, left: plotLeft }}
          role="img"
          aria-label={`${description.filter(Boolean).join('. ')}.`}
        >
          <defs>
            <HatchPattern id={`${id}hatch`} />
            {animate && (
              <clipPath id={`${id}draw`}>
                <rect width={width} height={height} className="motion-safe:animate-draw-line" />
              </clipPath>
            )}
          </defs>
          <XAxis hide dataKey="week" type="number" domain={edges} />
          <YAxis hide type="number" domain={[scale.bottom, scale.top]} />
          <ChartTooltip
            filterNull={false}
            isAnimationActive={false}
            content={
              <ChartTooltipContent
                labelFormatter={(_, [item]) => formatWeek((item.payload as Week).date)}
                formatter={(value, _name, item) => (
                  <div className="grid gap-1.5">
                    <span className="font-medium tabular-nums">{typeof value === 'number' ? withUnit(value) : missing}</span>
                    {typeof value === 'number' && (item.payload as Week).lowConfidence && (
                      <span className="text-muted-foreground">Semana con {fewReadings}</span>
                    )}
                  </div>
                )}
              />
            }
          />
          {scale.lines.map((line) => (
            <ReferenceLine key={line} y={line} stroke="var(--border)" strokeOpacity={0.75} />
          ))}
          <ReferenceLine y={scale.bottom} stroke="var(--border)" />
          {band && <ReferenceArea y1={band.low - bandRoom} y2={band.high + bandRoom} fill="var(--series)" fillOpacity={0.12} />}
          {gaps.map(({ from, to }) => (
            <ReferenceArea
              key={from}
              x1={Math.max(from - 0.5, edges[0])}
              x2={Math.min(to + 0.5, edges[1])}
              fill={`url(#${id}hatch)`}
              fillOpacity={1}
            />
          ))}
          {limit !== null && <ReferenceLine y={limit} stroke="var(--limit)" strokeWidth={1.5} strokeDasharray="4 5" />}
          <Line
            dataKey="value"
            type="linear"
            stroke="var(--color-value)"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            dot={false}
            activeDot={({ cx, cy, payload }: ActiveDotProps) => (
              <circle cx={cx} cy={cy} r={5} strokeWidth={2} className={dotClass(payload)} />
            )}
            isAnimationActive={false}
            shape={(curve: CurveProps) => (
              // Line sets its own clipPath, so ours goes on a group. The wider curve separates the line from the band.
              <g clipPath={animate ? `url(#${id}draw)` : undefined}>
                <Curve {...curve} className="" stroke="var(--card)" strokeWidth={6} />
                <Curve {...curve} />
              </g>
            )}
          />
          {/* Recharts makes its own dots again when the size changes, and they would move again. */}
          <ZIndexLayer zIndex={DefaultZIndexes.scatter}>{weeks.map(dot)}</ZIndexLayer>
          <ZIndexLayer zIndex={DefaultZIndexes.label}>
            {scale.lines.map((line, i) => (
              <text key={line} x={0} y={y(line) + 4} className="fill-muted-foreground tabular-nums">
                {scaleTexts[i]}
              </text>
            ))}
            {weeks
              .filter(({ week }) => week % NAMED === 0)
              .map(({ week, date }) => (
                <text
                  key={date}
                  x={x(week)}
                  y={height - 6}
                  textAnchor={week === 0 ? 'start' : week === weeks.length - 1 ? 'end' : 'middle'}
                  className="fill-muted-foreground"
                >
                  {formatShortDay(date)}
                </text>
              ))}
            {gapLabels()}
            {labels()}
          </ZIndexLayer>
        </LineChart>
      </ChartContainer>
    </div>
  );
}
