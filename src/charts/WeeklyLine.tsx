import { useEffect, useId } from 'react';
import { cn, type ClassValue } from 'cn';
import {
  DefaultZIndexes, Line, LineChart, ReferenceArea, ReferenceLine, XAxis, YAxis, ZIndexLayer, type ActiveDotProps,
} from 'recharts';
import type { Body } from '@/api/body';
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart';
import { addDays, formatDay, formatRange, formatShortDay, formatShortMonth } from '@/dates';
import { oneDecimal, upToTwo } from '@/numbers';
import { HatchPattern } from './HatchPattern';
import { StageBands } from './StageBands';
import { placeStages, stagesText } from './stage-bands-geometry';
import { gapsOf } from './horizon-geometry';
import { chartClass, haloClass, lineShape, lineStyle } from './line-parts';
import { useSize } from './use-size';
import {
  CHARACTER, DATES_ROOM, findPlace, footHeight, lineGaps, lineScale, namedWeeks, placeLabel, WITH_STAGES_HEIGHT, type Label,
} from './weekly-line-geometry';

/** The weeks of a period that has at least one complete week, or its days. */
type Series = NonNullable<Body['weight']['series']>;
/** One point: a week, or a day with `byDays`. */
type Week = Series['points'][number] & { week: number };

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
  /** Whether each point is a day, and not a week. */
  byDays?: boolean;
  /** What each day adds to its week. */
  readings: 'pesajes' | 'mediciones';
  /** What a point without data says, when it is not "Sin " and the readings. */
  missingText?: string;
  /** Lower, for two charts in one card. */
  short?: boolean;
  /** At least one point has a value. */
  series: Series;
  limit?: number | null;
  /** Where the middle half of the points is. */
  band?: Body['weight']['usualRange'];
  /** Whether it is drawn from left to right. */
  animate?: boolean;
  /** The stages that touch the period, oldest first, on the same scale of time. */
  stages?: Body['stages'];
  /** Without stages, keep their row empty when side by side, so the dates line up with a chart that has them. */
  stageRow?: 'side-by-side';
  /** The note about the stages, for the card to say with its other notes: "La última es …", or null. */
  onStagesNote?: (note: string | null) => void;
}

/** One point per week, or per day with `byDays`, with a scale at the left, which does not start at 0. */
export function WeeklyLine({
  name, unit, byDays = false, readings, series, limit = null, band = null, animate = false, stages = [], stageRow, onStagesNote, missingText, short = false,
}: WeeklyLineProps) {
  const id = useId();
  const withStages = stages.length > 0;
  const { ref, width, height } = useSize<HTMLDivElement>({ width: 326, height: withStages ? WITH_STAGES_HEIGHT : 222 });
  const appear = animate && 'motion-safe:animate-appear-point';

  const pointDays = byDays ? 1 : 7;
  const datesOf = (first: string, last = first) => formatRange(first, addDays(last, pointDays - 1));
  const weeks: Week[] = series.points.map((point, week) => ({ ...point, week }));
  const values = weeks.map(({ value }) => value);
  const known = values.filter((value) => value !== null);
  const last = values.findLastIndex((value) => value !== null);
  const latest = known[known.length - 1];

  const scale = lineScale(known, limit);
  // The kilos go without their unit, which is in the figure of the card. A percentage always has it.
  const scaleTexts = scale.lines.map((line) => upToTwo.format(line) + (unit === '%' ? ' %' : ''));
  const plotLeft = Math.ceil(Math.max(...scaleTexts.map((text) => text.length)) * CHARACTER) + 8;
  const foot = footHeight({ stages: withStages, keepRow: stageRow === 'side-by-side', height });
  const plotBottom = height - foot;
  const weekWidth = (width - INSET_RIGHT - plotLeft - INSET_LEFT) / Math.max(weeks.length - 1, 1);
  const x = (week: number) => plotLeft + INSET_LEFT + week * weekWidth;
  const y = (value: number) => plotBottom - ((value - scale.bottom) / (scale.top - scale.bottom)) * (plotBottom - HEAD);
  const edges = [-INSET_LEFT / weekWidth, weeks.length - 1 + INSET_RIGHT / weekWidth];
  const dates = weeks.map(({ week, date }) =>
    weeks.length > WEEKS_IN_A_YEAR && week < weeks.length - 1 ? `${formatShortMonth(date)} ${date.slice(0, 4)}` : formatShortDay(date),
  );
  const placed = placeStages(stages, weeks.map(({ date }) => date), x, [plotLeft, width], pointDays);
  const aboutStages = stagesText(stages, placed, series.range.to);
  useEffect(() => onStagesNote?.(aboutStages.note), [onStagesNote, aboutStages.note]);
  // A narrow band grows up to this height, or the line would hide it.
  const bandRoom = band ? Math.max(0, (scale.top - scale.bottom) / 15 - (band.high - band.low)) / 2 : 0;

  const missing = missingText ?? `Sin ${readings}`;
  const fewReadings = `menos de 3 ${readings}`;
  const gaps = gapsOf(values);
  const { open, joined } = lineGaps(values, byDays);
  /** The points that the line goes through; a null one breaks it. */
  const drawn = weeks.filter(({ week }) => !joined.has(week));
  const hatches = open.map(({ from, to }) => ({ from: Math.max(from - 0.5, edges[0]), to: Math.min(to + 0.5, edges[1]) }));
  const low = weeks.filter(({ value, lowConfidence }) => value !== null && lowConfidence);
  const withUnit = (value: number) => `${oneDecimal.format(value)} ${unit}`;
  const limitText = limit !== null && `${upToTwo.format(limit)} ${unit}`;
  const aboveLimit = limit !== null && latest > limit && `${withUnit(latest - limit)} arriba del límite`;

  const description = [
    byDays
      ? `${name} por día, del ${formatRange(series.range.from, series.range.to)}`
      : `${name} por semana, del ${formatDay(series.range.from)} al ${formatDay(series.range.to)}`,
    `De ${withUnit(known[0])} a ${withUnit(latest)}`,
    limitText && `Límite: ${limitText}${aboveLimit ? `, ${aboveLimit}` : ''}`,
    band && `${BAND_LABEL}: de ${withUnit(band.low)} a ${withUnit(band.high)}`,
    gaps.length > 0 && `${missing}: ${gaps.map(({ from, to }) => datesOf(weeks[from].date, weeks[to].date)).join(', ')}`,
    low.length > 0 && `Semanas con ${fewReadings}: ${low.map(({ date }) => datesOf(date)).join(', ')}`,
  ];
  const label = `${description.filter(Boolean).join('. ')}.${aboutStages.description ? ` ${aboutStages.description}` : ''}`;

  /** The last week, those with few readings and one between two gaps that break the line. */
  function dot({ week: index, value, lowConfidence }: Week, place: number) {
    if (value === null) return null;
    const alone = (drawn[place - 1]?.value ?? null) === null && (drawn[place + 1]?.value ?? null) === null;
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

  /** The names of the gaps, at the bottom, where the line never goes. One wider than its hatch is left out. */
  function gapLabels() {
    return hatches
      .filter(({ from, to }) => x(to) - x(from) >= missing.length * CHARACTER)
      .map(({ from, to }) => (
        <text key={from} x={x((from + to) / 2)} y={plotBottom - 8} textAnchor="middle" className={cn('fill-muted-foreground', haloClass)}>
          {missing}
        </text>
      ));
  }

  /**
   * The texts about the limit and the band, each one where neither the line nor another text crosses it.
   * Without such a place the limit is written anyway, and the band is not: the card explains it.
   */
  function labels() {
    const taken = drawn.map(({ week, value }) => (value === null ? null : { x: x(week), y: y(value) }));
    const latestWeeks = taken.filter((point) => point && aboveLimit && point.x > width - aboveLimit.length * CHARACTER - 8);
    const start = (baseline: number): Label => ({ x: plotLeft + INSET_LEFT, y: baseline, textAnchor: 'start' });
    const end = (baseline: number): Label => ({ x: width, y: baseline, textAnchor: 'end' });

    function put(text: string, place: Label, className: ClassValue) {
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
      texts.push(put(aboveLimit, end(highest - 12), ['fill-foreground font-semibold', appear]));
    }
    if (limit !== null) {
      const [over, under] = [y(limit) - 8, y(limit) + 17];
      const text = `Límite ${limitText}`;
      texts.push(put(text, placeLabel(text, [start(over), start(under), end(over), end(under)], taken), 'fill-limit font-semibold'));
      taken.push(null, { x: plotLeft, y: y(limit) }, { x: width, y: y(limit) });
    }
    if (band) {
      const [over, under] = [y(band.high) - 8, y(band.low) + 16];
      const place = findPlace(BAND_LABEL, [end(under), start(under), end(over), start(over)], taken);
      if (place) texts.push(put(BAND_LABEL, place, 'fill-link'));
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
                labelFormatter={(_, [item]) => datesOf((item.payload as Week).date)}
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
          {hatches.map(({ from, to }) => (
            <ReferenceArea key={from} x1={from} x2={to} fill={`url(#${id}hatch)`} fillOpacity={1} />
          ))}
          {limit !== null && <ReferenceLine y={limit} stroke="var(--limit)" strokeWidth={1.5} strokeDasharray="4 5" />}
          <Line
            {...lineStyle}
            dataKey="value"
            stroke="var(--color-value)"
            activeDot={({ cx, cy, payload }: ActiveDotProps) => (
              <circle cx={cx} cy={cy} r={5} strokeWidth={2} className={dotClass(payload)} />
            )}
            shape={lineShape(animate ? `${id}draw` : undefined, joined)}
          />
          {/* Recharts makes its own dots again when the size changes, and they would move again. */}
          <ZIndexLayer zIndex={DefaultZIndexes.scatter}>
            {drawn.map(dot)}
          </ZIndexLayer>
          <ZIndexLayer zIndex={DefaultZIndexes.label}>
            {scale.lines.map((line, i) => (
              <text key={line} x={0} y={y(line) + 4} className="fill-muted-foreground tabular-nums">
                {scaleTexts[i]}
              </text>
            ))}
            {namedWeeks(weeks.length, weekWidth, Math.max(...dates.map((date) => date.length))).map((week) => (
              <text
                key={week}
                x={x(week)}
                y={plotBottom + DATES_ROOM - 6}
                textAnchor={week === 0 ? 'start' : week === weeks.length - 1 ? 'end' : 'middle'}
                className="fill-muted-foreground"
              >
                {dates[week]}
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
