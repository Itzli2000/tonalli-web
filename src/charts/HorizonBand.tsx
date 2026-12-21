import { useId } from 'react';
import { LinearGradient, RadialGradient } from '@visx/gradient';
import { oneDecimal, upToTwo } from '@/numbers';
import { useSize } from './use-size';

const HEIGHT = 120;
const TOP = 24;
// 1.7 kg is 46 px, as in the mockup. Beyond the maximum the pill still says the real figure.
const PX_PER_KG = 27;
const MAX_BELOW = 72;
const MAX_ABOVE = 48;

function texts(marginKg: number): { pill: [string, string]; label: string } {
  if (marginKg === 0) return { pill: ['En el límite', ''], label: 'en el límite' };
  const kg = `${oneDecimal.format(Math.abs(marginKg))} kg`;
  return marginKg > 0
    ? { pill: [kg, ' de margen'], label: `${kg} debajo del límite` }
    : { pill: [kg, ' arriba'], label: `${kg} arriba del límite` };
}

/**
 * The weight as a horizon under the limit line: the distance from the curve's peak to the line is
 * the margin. The line runs edge to edge on a phone; its text keeps the screen margin.
 */
export function HorizonBand({ marginKg, limitKg }: { marginKg: number; limitKg: number }) {
  const id = useId();
  const { ref, width } = useSize<HTMLDivElement>({ width: 390, height: HEIGHT });
  const distance = Math.min(Math.abs(marginKg) * PX_PER_KG, marginKg < 0 ? MAX_ABOVE : MAX_BELOW);
  const limitY = marginKg < 0 ? TOP + distance : TOP;
  const peakY = marginKg < 0 ? TOP : TOP + distance;
  const center = width / 2;
  // The peak of a quadratic curve is halfway between its ends and its control point.
  const curve = `M -40 ${HEIGHT} Q ${center} ${2 * peakY - HEIGHT} ${width + 40} ${HEIGHT}`;
  const { pill, label } = texts(marginKg);

  return (
    <div ref={ref} className="relative h-30">
      <svg
        width={width}
        height={HEIGHT}
        role="img"
        aria-label={`Horizonte: tu peso está ${label} de ${upToTwo.format(limitKg)} kg`}
        className="absolute inset-0 block"
      >
        <RadialGradient id={`${id}glow`} from="var(--glow)" to="var(--glow)" toOpacity={0} cx="50%" cy="100%" r="70%" />
        <LinearGradient id={`${id}rim`} vertical={false}>
          <stop offset="0%" stopColor="var(--series)" stopOpacity={0} />
          <stop offset="50%" stopColor="var(--series)" />
          <stop offset="100%" stopColor="var(--series)" stopOpacity={0} />
        </LinearGradient>
        <path d={`${curve} Z`} fill={`url(#${id}glow)`} />
        <path d={curve} fill="none" stroke={`url(#${id}rim)`} strokeWidth={2.5} />
        <line x1={0} x2={width} y1={limitY} y2={limitY} className="stroke-limit" strokeWidth={1.5} strokeDasharray="4 5" />
        {/* The outline keeps the text readable where the curve passes behind it. */}
        <text
          y={limitY - 9}
          className="translate-x-6 fill-limit stroke-background stroke-4 text-xs font-semibold [paint-order:stroke] lg:translate-x-0"
        >
          Límite {upToTwo.format(limitKg)} kg
        </text>
        {/* In pixels, not as a share of the shape: a vertical line has no width to measure from. */}
        <LinearGradient
          id={`${id}margin`}
          from="var(--limit)"
          to="var(--series)"
          gradientUnits="userSpaceOnUse"
          x1={0}
          x2={0}
          y1={limitY}
          y2={peakY}
        />
        <line x1={center} x2={center} y1={limitY} y2={peakY} stroke={`url(#${id}margin)`} strokeWidth={2} />
        <circle data-testid="limit-dot" cx={center} cy={limitY} r={3.5} className="fill-limit" />
        <circle cx={center} cy={peakY} r={11} className="fill-series" fillOpacity={0.18} />
        <circle data-testid="peak-dot" cx={center} cy={peakY} r={5} className="fill-series stroke-background" strokeWidth={2} />
      </svg>
      <p
        data-testid="margin"
        aria-hidden="true"
        className="absolute left-1/2 ml-3.5 -translate-y-1/2 rounded-full border border-border bg-card px-3 py-1 text-xs leading-4 text-muted-foreground"
        style={{ top: (limitY + peakY) / 2 }}
      >
        <strong className="font-semibold text-foreground">{pill[0]}</strong>
        {pill[1]}
      </p>
    </div>
  );
}
