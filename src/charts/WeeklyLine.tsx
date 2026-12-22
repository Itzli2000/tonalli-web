import { useEffect, useId } from 'react';
import { cn, type ClassValue } from 'cn';
import {
  DefaultZIndexes, Line, LineChart, ReferenceArea, ReferenceLine, XAxis, YAxis, ZIndexLayer, type ActiveDotProps,
} from 'recharts';
import type { Body } from '@/api/body';
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart';
import { addDays, formatDay, formatRange, formatShortDay, formatShortMonth, formatWeek } from '@/dates';
import { oneDecimal, upToTwo } from '@/numbers';
import { HatchPattern } from './HatchPattern';
import { StageBands } from './StageBands';
import { placeStages, stagesText } from './stage-bands-geometry';
import { gapsOf } from './horizon-geometry';
import { chartClass, haloClass, lineShape, lineStyle } from './line-parts';
import { useSize } from './use-size';
import {
  CHARACTER, DATES_ROOM, footHeight, lineScale, namedWeeks, placeLabel, WITH_STAGES_HEIGHT, type Label,
} from './weekly-line-geometry';

/** The weeks of a period that has at least one complete week. */
type Series = NonNullable<Body['weight']['series']>;
/** `before` is the value of a week before the period, drawn in grey; its `value` is null. */
type Week = Series['points'][number] & { week: number; before: number | null };

const config = { value: { color: 'var(--series)' } } satisfies ChartConfig;
/** Above the plot, for a text over the highest week; and under it, for the dates. */
const HEAD = 20;
/** From the sides of the plot to the first and to the last week. */
const INSET_LEFT = 6;
const INSET_RIGHT = 12;
/** Longer than a year, a date says its month and year, but the last, which is recent. */
const WEEKS_IN_A_YEAR = 53;
const BAND_LABEL = 'Donde sueles estar';

/** Hollow when the average of the week comes from few readings. */
const dotClass = ({ lowConfidence }: Week) => (lowConfidence ? 'fill-card stroke-series' : 'fill-series stroke-card');

interface WeeklyLineProps {
  /** What the chart is about, for its description. */
  name: string;
  unit: 'kg' | '%';
  /** What each day adds to its week. */
  readings: 'pesajes' | 'mediciones';
  /** What a week without data says, when it is not "Sin " and the readings. */
  missingText?: string;
  /** Lower, for two charts in one card. */
  short?: boolean;
  /** At least one week has a value. */
  series: Series;
  limit?: number | null;
  /** Where the middle half of the weeks is. */
  band?: Body['weight']['usualRange'];
  /** Whether it is drawn from left to right. */
  animate?: boolean;
  /** In 7 d, the weeks before the period: grey, on the same scale, and counted for nothing else. */
  context?: Series | null;
  /** The stages that touch the period, oldest first, on the same scale of time. */
  stages?: Body['stages'];
  /** Without stages, keep their row empty when side by side, so the dates line up with a chart that has them. */
  stageRow?: 'side-by-side';
  /** The note about the stages, for the card to say with its other notes: "La última es …", or null. */
  onStagesNote?: (note: string | null) => void;
}

/** One point per week with a scale at the left, which does not start at 0. */
export function WeeklyLine({
  name, unit, readings, series, limit = null, band = null, animate = false, context = null, stages = [], stageRow, onStagesNote, missingText, short = false,
}: WeeklyLineProps) {
  const id = useId();
  const withStages = stages.length > 0;
  const { ref, width, height } = useSize<HTMLDivElement>({ width: 326, height: withStages ? WITH_STAGES_HEIGHT : 222 });
  const appear = animate && 'motion-safe:animate-appear-point';

  const earlier = context?.points ?? [];
  const weeks: Week[] = [
    ...earlier.map((point, week) => ({ ...point, week, value: null, before: point.value })),
    ...series.points.map((point, week) => ({ ...point, week: earlier.length + week, before: null })),
  ];
  const values = weeks.map(({ value }) => value);
  const known = values.filter((value) => value !== null);
  const earlierKnown = earlier.map(({ value }) => value).filter((value) => value !== null);
  const last = values.findLastIndex((value) => value !== null);
  const latest = known[known.length - 1];

  const scale = lineScale([...earlierKnown, ...known], limit);
  // The kilos go without their unit, which is in the figure of the card. A percentage always has it.
  const scaleTexts = scale.lines.map((line) => upToTwo.format(line) + (unit === '%' ? ' %' : ''));
  const plotLeft = Math.ceil(Math.max(...scaleTexts.map((text) => text.length)) * CHARACTER) + 8;
  const foot = footHeight({ stages: withStages, keepRow: stageRow === 'side-by-side', height });
  const plotBottom = height - foot;
  const weekWidth = (width - INSET_RIGHT - plotLeft - INSET_LEFT) / Math.max(weeks.length - 1, 1);
  const x = (week: number) => plotLeft + INSET_LEFT + week * weekWidth;
  const y = (value: number) => plotBottom - ((value - scale.bottom) / (scale.top - scale.bottom)) * (plotBottom - HEAD);
  const edges = [-INSET_LEFT / weekWidth, weeks.length - 1 + INSET_RIGHT / weekWidth];
  const placed = placeStages(stages, weeks.map(({ date }) => date), x, [plotLeft, width]);
  const aboutStages = stagesText(stages, placed, series.range.to);
  useEffect(() => onStagesNote?.(aboutStages.note), [onStagesNote, aboutStages.note]);
  // A narrow band grows up to this height, or the line would hide it.
  const bandRoom = band ? Math.max(0, (scale.top - scale.bottom) / 15 - (band.high - band.low)) / 2 : 0;

  const missing = missingText ?? `Sin ${readings}`;
  const fewReadings = `menos de 3 ${readings}`;
  // The weeks before only break their grey line: they are not hatched.
  const gaps = gapsOf(values.slice(earlier.length)).map(({ from, to }) => ({ from: from + earlier.length, to: to + earlier.length }));
  const low = weeks.filter(({ value, lowConfidence }) => value !== null && lowConfidence);
  const withUnit = (value: number) => `${oneDecimal.format(value)} ${unit}`;
  const limitText = limit !== null && `${upToTwo.format(limit)} ${unit}`;
  const aboveLimit = limit !== null && latest > limit && `${withUnit(latest - limit)} arriba del límite`;

  const description = [
    ...(context
      ? [
          `${name} de la semana del ${formatRange(series.range.from, series.range.to)}: ${withUnit(latest)}`,
          `Las ${earlier.length} semanas anteriores: ${earlier.map(({ value }) => (value === null ? missing.toLowerCase() : withUnit(value))).join(', ')}`,
        ]
      : [`${name} por semana, del ${formatDay(series.range.from)} al ${formatDay(series.range.to)}`, `De ${withUnit(known[0])} a ${withUnit(latest)}`]),
    limitText && `Límite: ${limitText}${aboveLimit ? `, ${aboveLimit}` : ''}`,
    band && `${BAND_LABEL}: de ${withUnit(band.low)} a ${withUnit(band.high)}`,
    gaps.length > 0 && `${missing}: ${gaps.map(({ from, to }) => formatRange(weeks[from].date, addDays(weeks[to].date, 6))).join(', ')}`,
    low.length > 0 && `Semanas con ${fewReadings}: ${low.map(({ date }) => formatWeek(date)).join(', ')}`,
  ];
  const label = `${description.filter(Boolean).join('. ')}.${aboutStages.description ? ` ${aboutStages.description}` : ''}`;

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

  /** The weeks before, in grey: small dots, and a line from one to the next that breaks at a week without data and reaches the first of the period. */
  function weeksBefore() {
    const points = [...earlier.map(({ value }) => value), series.points[0].value].map((value, week) =>
      value === null ? null : { x: x(week), y: y(value) },
    );
    const pieces: { x: number; y: number }[][] = [];
    points.forEach((point, week) => {
      if (point && points[week - 1]) pieces.at(-1)!.push(point);
      else if (point) pieces.push([point]);
    });
    return (
      <g className={cn(appear || undefined)}>
        {pieces
          .filter((piece) => piece.length > 1)
          .map((piece) => (
            <polyline
              key={piece[0].x}
              data-testid="before-line"
              points={piece.map(({ x, y }) => `${x},${y}`).join(' ')}
              fill="none"
              strokeWidth={1.5}
              strokeLinejoin="round"
              className="stroke-muted-foreground"
            />
          ))}
        {points.slice(0, earlier.length).map(
          (point, week) =>
            point && <circle key={week} data-testid="before" cx={point.x} cy={point.y} r={3} strokeWidth={1.5} className="fill-muted-foreground stroke-card" />,
        )}
      </g>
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
    <div ref={ref} className={cn('relative', short ? (withStages ? 'h-52' : 'h-40') : withStages ? 'h-63' : stageRow === 'side-by-side' ? 'h-55.5 xl:h-63' : 'h-55.5')}>
      <ChartContainer
        config={config}
        initialDimension={{ width, height }}
        className={chartClass}
      >
        <LineChart
          data={weeks}
          margin={{ top: HEAD, right: 0, bottom: foot, left: plotLeft }}
          role="img"
          aria-label={label}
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
                formatter={(value, _name, item) => {
                  const shown = typeof value === 'number' ? value : (item.payload as Week).before;
                  return (
                  <div className="grid gap-1.5">
                    <span className="font-medium tabular-nums">{shown === null ? missing : withUnit(shown)}</span>
                    {typeof value === 'number' && (item.payload as Week).lowConfidence && (
                      <span className="text-muted-foreground">Semana con {fewReadings}</span>
                    )}
                  </div>
                  );
                }}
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
            {...lineStyle}
            dataKey="value"
            stroke="var(--color-value)"
            activeDot={({ cx, cy, payload }: ActiveDotProps) => (
              <circle cx={cx} cy={cy} r={5} strokeWidth={2} className={dotClass(payload)} />
            )}
            shape={lineShape(animate ? `${id}draw` : undefined)}
          />
          {/* Recharts makes its own dots again when the size changes, and they would move again. */}
          <ZIndexLayer zIndex={DefaultZIndexes.scatter}>
            {context && weeksBefore()}
            {weeks.map(dot)}
          </ZIndexLayer>
          <ZIndexLayer zIndex={DefaultZIndexes.label}>
            {scale.lines.map((line, i) => (
              <text key={line} x={0} y={y(line) + 4} className="fill-muted-foreground tabular-nums">
                {scaleTexts[i]}
              </text>
            ))}
            {/* The five weeks of 7 d can each have its date, when there is room. */}
            {namedWeeks(weeks.length, context ? weekWidth : undefined)
              .map((week) => weeks[week])
              .map(({ week, date }) => (
                <text
                  key={date}
                  x={x(week)}
                  y={plotBottom + DATES_ROOM - 6}
                  textAnchor={week === 0 ? 'start' : week === weeks.length - 1 ? 'end' : 'middle'}
                  className="fill-muted-foreground"
                >
                  {weeks.length > WEEKS_IN_A_YEAR && week < weeks.length - 1 ? `${formatShortMonth(date)} ${date.slice(0, 4)}` : formatShortDay(date)}
                </text>
              ))}
            {gapLabels()}
            {labels()}
            {withStages && <StageBands stages={placed} top={plotBottom + DATES_ROOM + 4} />}
          </ZIndexLayer>
        </LineChart>
      </ChartContainer>
    </div>
  );
}
