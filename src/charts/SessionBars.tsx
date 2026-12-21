import { cn } from 'cn';
import { Bar, ComposedChart, DefaultZIndexes, ReferenceLine, XAxis, YAxis, ZIndexLayer } from 'recharts';
import type { Exercise } from '@/api/exercise';
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart';
import { formatDay } from '@/dates';
import { upToOne, whole } from '@/numbers';
import { countScale } from './bars-geometry';
import { chartClass, Reading } from './line-parts';
import { lastWith, sessionDates } from './session-axis';
import { useSize } from './use-size';
import { CHARACTER } from './weekly-line-geometry';

type Session = Exercise['sessions'][number] & { x: number };

const config = { volumeKg: { color: 'var(--series)' } } satisfies ChartConfig;
/** Above the plot and under it, for the dates. As in SessionLines, which is next to it. */
const HEAD = 20;
const FOOT = 22;
/** One session does not fill the card. */
const WIDEST = 28;
/** Between two bars, or less when there are many. */
const SPACE = 4;

const kilos = (value: number) => `${upToOne.format(value)} kg`;

interface SessionBarsProps {
  /** Oldest first. At least one has a tonnage. */
  sessions: Exercise['sessions'];
  /** Whether the bars grow. */
  animate?: boolean;
}

/** The tonnage of each session, evenly spaced. The last one, which is the figure of the card, has the full color. */
export function SessionBars({ sessions, animate = false }: SessionBarsProps) {
  const { ref, width, height } = useSize<HTMLDivElement>({ width: 326, height: 222 });

  const values = sessions.map(({ volumeKg }) => volumeKg);
  const known = values.filter((value) => value !== null);
  const last = lastWith(values);
  const end = sessions.length - 1;

  const scale = countScale(Math.max(...known));
  const scaleTexts = scale.lines.map((line) => `${whole.format(line)} kg`);
  const plotLeft = Math.ceil(Math.max(...scaleTexts.map((text) => text.length)) * CHARACTER) + 6;
  const plotBottom = height - FOOT;
  const step = (width - plotLeft) / sessions.length;
  const barWidth = Math.min(WIDEST, step - Math.min(SPACE, step * 0.3));
  const x = (index: number) => plotLeft + (index + 0.5) * step;
  const y = (value: number) => plotBottom - (value / scale.top) * (plotBottom - HEAD);
  const data: Session[] = sessions.map((session, index) => ({ ...session, x: x(index) }));

  const description = [
    end === 0
      ? `Tonelaje de 1 sesión, el ${formatDay(sessions[0].day)}`
      : `Tonelaje de ${sessions.length} sesiones, del ${formatDay(sessions[0].day)} al ${formatDay(sessions[end].day)}`,
    known.length === 1
      ? kilos(known[0])
      : `De ${kilos(Math.min(...known))} a ${kilos(Math.max(...known))}, el último ${kilos(known[known.length - 1])}`,
  ];

  function bar(value: number | null, index: number) {
    if (value === null) return null;
    return (
      <rect
        key={index}
        data-testid="bar"
        x={x(index) - barWidth / 2}
        y={y(value)}
        width={barWidth}
        height={plotBottom - y(value)}
        rx={1.5}
        className={cn(
          index === last ? 'fill-series' : 'fill-series/42',
          animate && 'origin-bottom [transform-box:fill-box] motion-safe:animate-grow',
        )}
        style={animate ? { animationDelay: `${Math.round((200 * index) / Math.max(end, 1))}ms` } : undefined}
      />
    );
  }

  return (
    <div ref={ref} className="relative h-55.5">
      <ChartContainer config={config} initialDimension={{ width, height }} className={chartClass}>
        <ComposedChart
          data={data}
          margin={{ top: HEAD, right: 0, bottom: FOOT, left: plotLeft }}
          role="img"
          aria-label={`${description.join('. ')}.`}
        >
          {/* In pixels, so a session is read at its bar. */}
          <XAxis hide dataKey="x" type="number" domain={[plotLeft, width]} />
          <YAxis hide type="number" domain={[0, scale.top]} />
          <ChartTooltip
            filterNull={false}
            isAnimationActive={false}
            content={
              <ChartTooltipContent
                labelFormatter={(_, [item]) => formatDay((item.payload as Session).day)}
                formatter={(_value, _name, item) => {
                  const { volumeKg } = item.payload as Session;
                  return (
                    <dl className="grid w-full">
                      <Reading name="Tonelaje" text={volumeKg === null ? null : kilos(volumeKg)} />
                    </dl>
                  );
                }}
              />
            }
          />
          {scale.lines.map((line) => (
            <ReferenceLine key={line} y={line} stroke="var(--border)" strokeOpacity={0.75} />
          ))}
          <ReferenceLine y={0} stroke="var(--border)" />
          {/* Recharts makes its own bars again when the size changes, and they would grow again. It only reads these.
              Ours go over the lines of the scale. */}
          <Bar dataKey="volumeKg" shape={() => null} isAnimationActive={false} />
          <ZIndexLayer zIndex={DefaultZIndexes.scatter}>{values.map(bar)}</ZIndexLayer>
          <ZIndexLayer zIndex={DefaultZIndexes.label}>
            {scale.lines.map((line, i) => (
              <text key={line} x={0} y={y(line) + 4} className="fill-muted-foreground tabular-nums">
                {scaleTexts[i]}
              </text>
            ))}
            {sessionDates(sessions.map(({ day }) => day), x, plotLeft, width).map((date) => (
              <text key={date.x} x={date.x} y={height - 6} textAnchor="middle" className="fill-muted-foreground">
                {date.text}
              </text>
            ))}
          </ZIndexLayer>
        </ComposedChart>
      </ChartContainer>
    </div>
  );
}
