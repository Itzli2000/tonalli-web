import { useId } from 'react';
import { cn } from 'cn';
import { DefaultZIndexes, Line, LineChart, ReferenceLine, XAxis, YAxis, ZIndexLayer, type ActiveDotProps } from 'recharts';
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart';
import { countOf, fromTo, pointDates, pointLabel, slotsOf, type ExercisePoint } from './exercise-points';
import { upToOne, upToTwo } from '@/numbers';
import { chartClass, haloClass, lineShape, lineStyle, Reading } from './line-parts';
import { lastWith } from './session-axis';
import { useSize } from './use-size';
import { CHARACTER, lineScale, placeLabel, type Label } from './weekly-line-geometry';

type Session = ExercisePoint & { index: number };

const LINES = [
  { key: 'oneRepMaxKg', name: '1RM estimado', id: 'one-rep-max', dot: 'fill-series stroke-card', label: 'fill-link' },
  { key: 'heaviestKg', name: 'Peso más alto', id: 'heaviest', dot: 'fill-muted-foreground stroke-card', label: 'fill-muted-foreground' },
] as const;
type SessionLine = (typeof LINES)[number];

const config = {
  oneRepMaxKg: { color: 'var(--series)' },
  heaviestKg: { color: 'var(--muted-foreground)' },
} satisfies ChartConfig;
/** Above the plot, for a name over the highest session; and under it, for the dates. */
const HEAD = 20;
const FOOT = 22;
/** From the sides of the plot to the first and to the last session. */
const INSET = 12;
/** From one baseline to the next one. */
const TEXT = 16;

const kilos = (value: number) => `${upToOne.format(value)} kg`;

/** A record is only of the 1RM. */
const dotClass = ({ key, dot }: SessionLine, { isRecord }: Session) =>
  key === 'oneRepMaxKg' && isRecord ? 'fill-card stroke-series' : dot;

interface SessionLinesProps {
  /** Oldest first: sessions, or the best of each week or month. At least one has a weight. */
  points: ExercisePoint[];
  /** The last day of the period. A date of another year says its year. */
  today: string;
  /** Whether the lines are drawn from left to right. */
  animate?: boolean;
}

/** The estimated 1RM and the heaviest weight of each point, evenly spaced, with hollow circles on the records. */
export function SessionLines({ points, today, animate = false }: SessionLinesProps) {
  const id = useId();
  const { ref, width, height } = useSize<HTMLDivElement>({ width: 326, height: 222 });

  // A week or a month without sessions is a gap in the lines.
  const data: Session[] = slotsOf(points).map((point, index) => ({ ...point, index }));
  const unit = points[0].unit;
  const end = data.length - 1;
  const lines = LINES.map((line) => {
    const values = data.map((session) => session[line.key]);
    return { ...line, values, known: values.filter((value) => value !== null), last: lastWith(values) };
  }).filter(({ known }) => known.length > 0);

  const scale = lineScale(lines.flatMap(({ known }) => known), null);
  const scaleTexts = scale.lines.map((line) => `${upToTwo.format(line)} kg`);
  const plotLeft = Math.ceil(Math.max(...scaleTexts.map((text) => text.length)) * CHARACTER) + 4;
  const plotBottom = height - FOOT;
  const step = (width - plotLeft - 2 * INSET) / Math.max(end, 1);
  // One session goes in the middle.
  const x = (index: number) => (end === 0 ? (plotLeft + width) / 2 : plotLeft + INSET + index * step);
  const y = (value: number) => plotBottom - ((value - scale.bottom) / (scale.top - scale.bottom)) * (plotBottom - HEAD);
  const edges = end === 0 ? [-1, 1] : [-INSET / step, end + INSET / step];

  const records = data.filter(({ isRecord }) => isRecord);
  const description = [
    end === 0
      ? `Progresión en ${countOf(unit, 1)}, ${unit === 'session' ? 'el ' : ''}${pointLabel(data[0], today)}`
      : `Progresión en ${countOf(unit, points.length)}, ${fromTo(data[0], data[end], today)}`,
    ...lines.map(({ name, known }) =>
      known.length === 1 ? `${name}: ${kilos(known[0])}` : `${name}: de ${kilos(known[0])} a ${kilos(known[known.length - 1])}`,
    ),
    records.length > 0 && `Récords: ${records.map((point) => pointLabel(point, today)).join(', ')}`,
  ];

  /** The last session of a line, the records and a session between two without the figure, which has no line. */
  function dot(line: (typeof lines)[number], session: Session) {
    const { values, last, key, id: lineId } = line;
    const { index } = session;
    const value = values[index];
    if (value === null) return null;
    const alone = (values[index - 1] ?? null) === null && (values[index + 1] ?? null) === null;
    const record = key === 'oneRepMaxKg' && session.isRecord;
    const kind = index === last ? `last-${lineId}` : record ? 'record' : alone ? 'alone' : null;
    return (
      kind && (
        <circle
          key={`${key}${index}`}
          data-testid={kind}
          cx={x(index)}
          cy={y(value)}
          r={record ? 4 : 5}
          strokeWidth={2}
          className={cn(dotClass(line, session), animate && 'motion-safe:animate-appear-point')}
        />
      )
    );
  }

  /** The name of each line, next to its last session, where no line crosses it. */
  function names() {
    const points = lines.map(({ values }) => values.map((value, i) => (value === null ? null : { x: x(i), y: y(value) })));
    const taken = points.flatMap((line) => [...line, null]);
    const lastYs = lines.map(({ values, last }) => y(values[last]!));
    // Two dots of one session can be closer than their names.
    const apart = Math.max(0, TEXT - Math.abs(lastYs[0] - (lastYs[1] ?? Infinity))) / 2;

    return lines.map(({ name, label, last }, i) => {
      const room = name.length * CHARACTER;
      function around(left: number, textAnchor: Label['textAnchor']): Label[] {
        const near = points[i].filter((point) => point && point.x > left - step && point.x < left + room + step).map((point) => point!.y);
        const at = textAnchor === 'start' ? left : left + room;
        return [
          { x: at, y: Math.min(...near, lastYs[i]) - 10, textAnchor },
          { x: at, y: Math.max(...near, lastYs[i]) + 18, textAnchor },
        ];
      }
      let place: Label;
      if (end === 0) {
        place = { x: x(0) + 12, y: lastYs[i] + 4 + (i === 0 ? -apart : apart), textAnchor: 'start' };
      } else {
        const [over, under] = around(Math.min(width, Math.max(x(last) + 5, plotLeft + room)) - room, 'end');
        const atStart = around(plotLeft + INSET, 'start');
        const places = i === 0 ? [over, under, ...atStart] : [under, over, ...atStart.reverse()];
        place = placeLabel(name, places.filter((spot) => spot.y < plotBottom), taken);
        const left = place.textAnchor === 'start' ? place.x : place.x - room;
        taken.push(null, { x: left, y: place.y - 4 }, { x: left + room, y: place.y - 4 });
      }
      return (
        <text key={name} {...place} className={cn(haloClass, label)}>
          {name}
        </text>
      );
    });
  }

  return (
    <div ref={ref} className="relative h-55.5">
      <ChartContainer config={config} initialDimension={{ width, height }} className={chartClass}>
        <LineChart
          data={data}
          margin={{ top: HEAD, right: 0, bottom: FOOT, left: plotLeft }}
          role="img"
          aria-label={`${description.filter(Boolean).join('. ')}.`}
        >
          {animate && (
            <defs>
              <clipPath id={`${id}draw`}>
                <rect width={width} height={height} className="motion-safe:animate-draw-line" />
              </clipPath>
            </defs>
          )}
          <XAxis hide dataKey="index" type="number" domain={edges} />
          <YAxis hide type="number" domain={[scale.bottom, scale.top]} />
          <ChartTooltip
            filterNull={false}
            isAnimationActive={false}
            content={
              <ChartTooltipContent
                labelFormatter={(_, [item]) => pointLabel(item.payload as Session, today)}
                formatter={(_value, _name, item) => {
                  const session = item.payload as Session;
                  return (
                    <div className="grid w-full gap-1">
                      <dl className="grid gap-1">
                        {LINES.map(({ key, name }) => {
                          const value = session[key];
                          return <Reading key={key} name={name} text={value === null ? null : kilos(value)} />;
                        })}
                      </dl>
                      {session.isRecord && <p className="font-medium">Récord</p>}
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
          {/* The 1RM goes over the weight. The label of a session has both figures, so only one line gives it. */}
          {lines.toReversed().map((line) => (
            <Line
              key={line.key}
              {...lineStyle}
              dataKey={line.key}
              className={line.id}
              // With one session Recharts adds its own dot even without one.
              dot={() => <g />}
              stroke={`var(--color-${line.key})`}
              tooltipType={line === lines[0] ? undefined : 'none'}
              activeDot={({ cx, cy, payload }: ActiveDotProps) => (
                <circle cx={cx} cy={cy} r={5} strokeWidth={2} className={dotClass(line, payload)} />
              )}
              shape={lineShape(animate ? `${id}draw` : undefined)}
            />
          ))}
          {/* Recharts makes its own dots again when the size changes, and they would move again. */}
          <ZIndexLayer zIndex={DefaultZIndexes.scatter}>
            {lines.toReversed().map((line) => data.map((session) => dot(line, session)))}
          </ZIndexLayer>
          <ZIndexLayer zIndex={DefaultZIndexes.label}>
            {scale.lines.map((line, i) => (
              <text key={line} x={0} y={y(line) + 4} className="fill-muted-foreground tabular-nums">
                {scaleTexts[i]}
              </text>
            ))}
            {pointDates(data, x, plotLeft, width, today).map((date) => (
              <text key={date.x} x={date.x} y={height - 6} textAnchor="middle" className="fill-muted-foreground">
                {date.text}
              </text>
            ))}
            {names()}
          </ZIndexLayer>
        </LineChart>
      </ChartContainer>
    </div>
  );
}
