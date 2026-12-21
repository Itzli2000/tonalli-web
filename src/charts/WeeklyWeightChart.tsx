import { useId } from 'react';
import { Group } from '@visx/group';
import { scaleLinear } from '@visx/scale';
import { LinePath } from '@visx/shape';
import type { Home } from '@/api/home';
import { formatRange } from '@/dates';
import { oneDecimal, upToTwo } from '@/numbers';
import { useSize } from './use-size';

interface WeeklyWeightChartProps {
  series: Home['weightSeries'];
  usualRange: Home['usualRange'];
  limitKg: number | null;
}

const INSET = 6;
const TOP = 28;
const AXIS = 24;
/** Room for "Tu rango habitual" between the lowest week and the axis. */
const RANGE_LABEL = 22;
const GAP_LABEL_WIDTH = 76;
const month = new Intl.DateTimeFormat('es-MX', { month: 'short', timeZone: 'UTC' });

/** The first week of each month; the first one is left out when the next label would touch it. */
function monthTicks(points: { date: string }[]) {
  const ticks = points.flatMap(({ date }, index) =>
    index === 0 || date.slice(0, 7) !== points[index - 1].date.slice(0, 7)
      ? [{ index, label: month.format(new Date(date)).replace('.', '') }]
      : [],
  );
  return ticks.length > 1 && ticks[1].index < 2 ? ticks.slice(1) : ticks;
}

/** The last 12 complete weeks of weight. A week without weigh-ins cuts the line and is named. */
export function WeeklyWeightChart({ series: { points, gaps }, usualRange, limitKg }: WeeklyWeightChartProps) {
  const id = useId();
  const { ref, width, height } = useSize<HTMLDivElement>({ width: 330, height: 150 });
  const weights = points.flatMap(({ value }) => value ?? []);
  if (weights.length === 0) {
    return <p className="text-sm text-muted-foreground">Sin pesajes en las últimas 12 semanas</p>;
  }

  const inDomain = limitKg === null ? weights : [...weights, limitKg];
  const low = Math.min(...inDomain);
  const high = Math.max(...inDomain);
  const axisY = height - AXIS;
  const plotBottom = axisY - RANGE_LABEL;
  // At least 1 kg from top to bottom, so a flat month does not look like a mountain.
  const y = scaleLinear({ domain: [low, Math.max(high, low + 1)], range: [plotBottom, TOP] });
  const x = scaleLinear({ domain: [0, Math.max(points.length - 1, 1)], range: [INSET, width - INSET] });
  const halfWeek = (x(1) - x(0)) / 2;
  const last = points.findLastIndex(({ value }) => value !== null);

  const drawnGaps = gaps.map((gap) => {
    const inGap = points.flatMap(({ date }, index) => (date >= gap.from && date <= gap.to ? [index] : []));
    const left = x(inGap[0]) - halfWeek;
    const gapWidth = x(inGap[inGap.length - 1]) + halfWeek - left;
    return { ...gap, left, width: gapWidth, fits: gapWidth >= GAP_LABEL_WIDTH };
  });
  const notes = drawnGaps.filter(({ fits }) => !fits).map(({ label, from, to }) => `${label}: ${formatRange(from, to)}`);
  if (points.some(({ value, lowConfidence }) => value !== null && lowConfidence)) {
    notes.push('Punto hueco: semana con pocos pesajes');
  }
  const limitText = limitKg === null ? '' : `Límite ${upToTwo.format(limitKg)} kg`;
  const label = [
    `Peso semanal de las últimas 12 semanas: de ${oneDecimal.format(weights[0])} a ${oneDecimal.format(weights[weights.length - 1])} kg`,
    limitText,
    ...gaps.map((gap) => gap.label),
  ];

  return (
    <>
      {/* The drawing is absolute so its size never pushes the box it is measured from. */}
      <div ref={ref} className="relative h-[150px] lg:h-auto lg:min-h-[230px] lg:flex-1">
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={label.filter(Boolean).join('. ') + '.'}
          className="absolute inset-0 block text-xs"
        >
          <pattern id={id} width={6} height={6} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line y2={6} className="stroke-muted-foreground opacity-35" strokeWidth={1.5} />
          </pattern>
          {usualRange && (
            <>
              <rect
                width={width}
                y={y(usualRange.high)}
                height={y(usualRange.low) - y(usualRange.high)}
                className="fill-series opacity-12 dark:opacity-18"
              />
              <text x={width} y={y(usualRange.low) + 15} textAnchor="end" className="fill-link">
                Tu rango habitual
              </text>
            </>
          )}
          {drawnGaps.map((gap) => (
            <Group key={gap.from} data-testid="gap" left={gap.left}>
              <rect y={TOP} width={gap.width} height={plotBottom - TOP} fill={`url(#${id})`} />
              {gap.fits && (
                <text y={(TOP + plotBottom) / 2} textAnchor="middle" className="fill-foreground">
                  {gap.label.split(', ').map((line, index) => (
                    <tspan key={line} x={gap.width / 2} dy={index * 15}>
                      {line}
                    </tspan>
                  ))}
                </text>
              )}
            </Group>
          ))}
          {limitKg !== null && (
            <g data-testid="limit">
              <line x2={width} y1={y(limitKg)} y2={y(limitKg)} className="stroke-limit" strokeWidth={1.5} strokeDasharray="4 5" />
              <text y={y(limitKg) - 6} className="fill-limit stroke-card stroke-3 font-semibold [paint-order:stroke]">
                {limitText}
              </text>
            </g>
          )}
          <LinePath
            data-testid="line"
            data={points}
            defined={({ value }) => value !== null}
            x={(_, index) => x(index)}
            y={({ value }) => y(value ?? 0)}
            className="stroke-series"
            strokeWidth={2.25}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {points.map(({ date, value, lowConfidence }, index) => {
            if (value === null) return null;
            const alone = (points[index - 1]?.value ?? null) === null && (points[index + 1]?.value ?? null) === null;
            const kind = index === last ? 'last' : lowConfidence ? 'low-confidence' : alone ? 'alone' : null;
            if (!kind) return null;
            return (
              <circle
                key={date}
                data-testid={kind}
                cx={x(index)}
                cy={y(value)}
                r={kind === 'last' ? 5 : 4}
                strokeWidth={2}
                className={lowConfidence ? 'fill-card stroke-series' : 'fill-series stroke-card'}
              />
            );
          })}
          <line x2={width} y1={axisY} y2={axisY} className="stroke-border" />
          {monthTicks(points).map(({ index, label: name }) => (
            <text
              key={index}
              x={index === 0 ? 0 : x(index)}
              y={height - 6}
              textAnchor={index === 0 ? 'start' : index === points.length - 1 ? 'end' : 'middle'}
              className="fill-muted-foreground"
            >
              {name}
            </text>
          ))}
        </svg>
      </div>
      {notes.map((note) => (
        <p key={note} className="text-xs text-muted-foreground">
          {note}
        </p>
      ))}
    </>
  );
}
