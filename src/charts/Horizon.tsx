import { useId } from 'react';
import { cn } from 'cn';
import {
  Area, ComposedChart, Curve, DefaultZIndexes, Line, ReferenceArea, ReferenceLine, XAxis, YAxis, ZIndexLayer,
  type ActiveDotProps, type CurveProps, type DotItemDotProps,
} from 'recharts';
import type { Home } from '@/api/home';
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart';
import { addDays, formatRange, formatWeek } from '@/dates';
import { oneDecimal, upToTwo } from '@/numbers';
import { glowCurve } from './horizon-curve';
import { gapsOf, horizonGeometry, monthTicks } from './horizon-geometry';
import { useSize } from './use-size';

type Week = Home['weightSeries']['points'][number] & { week: number };

const config = { value: { label: 'Peso', color: 'var(--series)' } } satisfies ChartConfig;
/** "Sin pesajes" is 64 px wide; as in the approved image, it may touch both sides of its gap. */
const GAP_LABEL_WIDTH = 60;
/** Text that can have a line or the hatching behind it. */
const haloClass = 'stroke-background stroke-4 [paint-order:stroke]';

/** Hollow when the average of the week comes from few weigh-ins. */
const dotClass = ({ lowConfidence }: Week) => (lowConfidence ? 'fill-background stroke-series' : 'fill-series stroke-background');

function marginText(marginKg: number): { figure: string; rest: string; described: string } {
  if (marginKg === 0) return { figure: 'En el límite', rest: '', described: 'en el límite' };
  const figure = `${oneDecimal.format(Math.abs(marginKg))} kg`;
  return marginKg > 0
    ? { figure, rest: ' de margen', described: `${figure} debajo del límite` }
    : { figure, rest: ' arriba del límite', described: `${figure} arriba del límite` };
}

interface HorizonProps {
  series: Home['weightSeries'];
  /** null without a limit or without a weight. */
  marginKg: number | null;
  /** null without a limit: only the weight is drawn. */
  limitKg: number | null;
  /** Whether it is drawn from left to right. */
  animate?: boolean;
}

/**
 * The weekly weight of the last 12 weeks as a horizon under the limit line. It goes from edge to
 * edge of the screen, and its text stays in the column it is placed in.
 */
export function Horizon({ series, marginKg, limitKg, animate = false }: HorizonProps) {
  const id = useId();
  const { ref: columnRef, width: columnWidth } = useSize<HTMLDivElement>({ width: 342, height: 0 });
  const { ref, width, height } = useSize<HTMLDivElement>({ width: 390, height: 196 });
  const clip = animate ? `url(#${id}draw)` : undefined;
  const appear = animate ? 'motion-safe:animate-appear' : '';

  const weeks: Week[] = series.points.map((point, week) => ({ ...point, week }));
  const values = weeks.map(({ value }) => value);
  const inset = (width - columnWidth) / 2;
  const { x, y, weekWidth, domain, limitY, limitLabelY, marginY, first, few } = horizonGeometry({
    values, limitKg, marginKg, width, height, inset,
  });
  const weekAt = (pixel: number) => (pixel - inset) / weekWidth;
  const months = monthTicks(weeks.map(({ date }) => date));
  const lastWeek = weeks.findLastIndex(({ value }) => value !== null);

  const gaps = gapsOf(values).map((gap) => ({ ...gap, yet: few && gap.before }));
  const known = values.filter((value) => value !== null);
  const low = weeks.filter(({ value, lowConfidence }) => value !== null && lowConfidence);
  const gapDates = gaps
    .filter(({ yet }) => !yet)
    .map(({ from, to }) => formatRange(weeks[from].date, addDays(weeks[to].date, 6)))
    .join(', ');
  const gapNote = gapDates && `Sin pesajes: ${gapDates}`;
  const limitText = limitKg === null ? null : `${upToTwo.format(limitKg)} kg`;
  const text = marginKg === null ? null : marginText(marginKg);
  const description = [
    limitText === null
      ? 'Horizonte'
      : `Horizonte: ${text ? `tu peso está ${text.described}` : 'límite'} de ${limitText}`,
    known.length === 0
      ? 'Aún sin pesajes'
      : `Peso semanal de las últimas ${weeks.length} semanas: de ${oneDecimal.format(known[0])} a ${oneDecimal.format(known[known.length - 1])} kg`,
    gapNote,
    low.length > 0 && `Semanas con pocos pesajes: ${low.map(({ date }) => formatWeek(date)).join(', ')}`,
  ];

  /** The last week, the weeks with few weigh-ins and a week between two gaps, which has no line. */
  function dot({ cx, cy, index }: DotItemDotProps) {
    const { value, lowConfidence } = weeks[index];
    if (value === null || cx === undefined || cy === undefined) return null;
    const alone = (values[index - 1] ?? null) === null && (values[index + 1] ?? null) === null;
    const kind = index === lastWeek ? 'last' : lowConfidence ? 'low-confidence' : alone ? 'alone' : null;
    if (!kind) return null;
    return (
      <g key={index} className={appear}>
        {kind === 'last' && <circle cx={cx} cy={cy} r={11} className="fill-series opacity-20" />}
        {/* A hollow dot over the halo keeps the same size as a full one. */}
        <circle
          data-testid={kind}
          cx={cx}
          cy={cy}
          r={kind === 'last' ? 5 : 4}
          strokeWidth={2}
          className={dotClass(weeks[index])}
        />
      </g>
    );
  }

  return (
    <div ref={columnRef}>
      <div
        ref={ref}
        // Edge to edge: up to the screen on a phone, and up to the sidebar (40 px of the shell and 8 px of the column) from lg.
        className="relative mx-[calc(50%-50vw)] h-49 lg:mx-[calc(-48px-max(0px,(100vw-80rem)/2))] lg:h-60.5"
      >
        <ChartContainer
          config={config}
          initialDimension={{ width, height }}
          // Recharts makes its layers focusable, so a tap would outline them. Only the chart itself takes the focus.
          className="absolute inset-0 aspect-auto [&_g]:outline-hidden"
        >
          <ComposedChart
            data={weeks}
            margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
            role="img"
            aria-label={`${description.filter(Boolean).join('. ')}.`}
          >
            <defs>
              <pattern id={`${id}hatch`} width={6} height={6} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <line y2={6} className="stroke-muted-foreground opacity-35" strokeWidth={1.5} />
              </pattern>
              <linearGradient id={`${id}line`} gradientUnits="userSpaceOnUse" x1={x(0)} x2={x(0) + (width - 2 * inset) * 0.6}>
                <stop stopColor="var(--color-value)" stopOpacity={0.35} />
                <stop offset="1" stopColor="var(--color-value)" />
              </linearGradient>
              <linearGradient id={`${id}glow`} gradientUnits="userSpaceOnUse" x2={0} y1={Math.min(limitY, ...known.map(y))} y2={height}>
                <stop stopColor="var(--glow)" />
                <stop offset="1" stopColor="var(--glow)" stopOpacity={0} />
              </linearGradient>
              <linearGradient id={`${id}edge`}>
                <stop stopColor="white" stopOpacity={0} />
                <stop offset="0.12" stopColor="white" />
              </linearGradient>
              {animate && (
                <clipPath id={`${id}draw`}>
                  <rect width={width} height={height} className="motion-safe:animate-draw" />
                </clipPath>
              )}
              <mask id={`${id}fade`} maskUnits="userSpaceOnUse" x={0} y={0} width={width} height={height}>
                <rect width={width} height={height} fill={`url(#${id}edge)`} />
              </mask>
            </defs>
            <XAxis
              dataKey="week"
              type="number"
              domain={[weekAt(0), weekAt(width)]}
              ticks={months.map(({ week }) => week)}
              tickFormatter={(week: number) => months.find((tick) => tick.week === week)?.label ?? ''}
              interval={0}
              axisLine={false}
              tickLine={false}
              tickMargin={6}
              // shadcn's own rule for this text does not match the markup of Recharts 3.8, which leaves it #666.
              tick={{ fill: 'var(--muted-foreground)' }}
              mirror
            />
            <YAxis hide type="number" domain={domain} allowDataOverflow />
            <ChartTooltip
              filterNull={false}
              isAnimationActive={false}
              content={
                <ChartTooltipContent
                  labelFormatter={(_, [item]) => formatWeek((item.payload as Week).date)}
                  formatter={(value, _name, item) => (
                    <div className="grid gap-1.5">
                      <span className="font-medium tabular-nums">
                        {typeof value === 'number' ? `${oneDecimal.format(value)} kg` : 'Sin pesajes'}
                      </span>
                      {(item.payload as Week).lowConfidence && (
                        <span className="text-muted-foreground">Semana con pocos pesajes</span>
                      )}
                    </div>
                  )}
                />
              }
            />
            {gaps.map(({ from, to, yet }) => (
              <ReferenceArea
                key={from}
                x1={from - 0.5}
                x2={to + 0.5}
                y1={domain[1] - (domain[1] - domain[0]) * ((limitY + 8) / height)}
                y2={domain[1] - (domain[1] - domain[0]) * ((height - 30) / height)}
                fill={`url(#${id}hatch)`}
                fillOpacity={1}
                label={
                  (to - from + 1) * weekWidth < GAP_LABEL_WIDTH
                    ? undefined
                    : { value: yet ? 'Aún sin pesajes' : 'Sin pesajes', position: 'insideBottom', offset: 10, className: cn('fill-foreground', haloClass) }
                }
              />
            ))}
            <Area
              dataKey="value"
              type={glowCurve({ start: x(0), end: x(weeks.length - 1), width, halfWeek: weekWidth / 2 })}
              baseValue={domain[0]}
              fill={`url(#${id}glow)`}
              fillOpacity={1}
              mask={`url(#${id}fade)`}
              stroke="none"
              activeDot={false}
              tooltipType="none"
              isAnimationActive={false}
              clipPath={clip}
            />
            {limitKg !== null && <ReferenceLine y={limitKg} stroke="var(--limit)" strokeWidth={1.5} strokeDasharray="4 5" />}
            <Line
              dataKey="value"
              type="monotone"
              stroke={`url(#${id}line)`}
              strokeWidth={2.5}
              strokeLinecap="round"
              dot={dot}
              activeDot={({ cx, cy, payload }: ActiveDotProps) => (
                <circle cx={cx} cy={cy} r={5} strokeWidth={2} className={dotClass(payload)} />
              )}
              isAnimationActive={false}
              // Line sets its own clipPath, so ours has to go on the curve it draws.
              shape={(curve: CurveProps) => <Curve {...curve} clipPath={clip} />}
            />
            <ZIndexLayer zIndex={DefaultZIndexes.label}>
              {limitText !== null && (
                <text x={inset} y={limitLabelY} className={cn('fill-limit font-semibold', haloClass)}>
                  Límite {limitText}
                </text>
              )}
              {first && (
                <text x={first.x} y={first.y} className="fill-muted-foreground tabular-nums">
                  {oneDecimal.format(first.value)}
                </text>
              )}
              {text && (
                <text
                  data-testid="margin"
                  x={width - inset}
                  y={marginY}
                  textAnchor="end"
                  className={cn('fill-muted-foreground text-[13px]', haloClass, appear)}
                >
                  <tspan className="fill-foreground text-[15px] font-semibold">{text.figure}</tspan>
                  {text.rest}
                </text>
              )}
            </ZIndexLayer>
          </ComposedChart>
        </ChartContainer>
      </div>
      {gapNote && <p className="mt-1 text-xs text-muted-foreground">{gapNote}</p>}
      {low.length > 0 && <p className="mt-1 text-xs text-muted-foreground">Punto hueco: semana con pocos pesajes</p>}
    </div>
  );
}
