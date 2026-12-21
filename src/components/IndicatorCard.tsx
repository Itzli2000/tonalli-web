import { useId } from 'react';
import { cn } from 'cn';

interface IndicatorCardProps {
  label: string;
  /** Already written for people; null means no data. */
  value: string | null;
  detail: string;
  /** Value divided by goal: 1 is the goal. Without it there is no meter. */
  goalRatio?: number | null;
  /** For a figure that is not recent. */
  dimmed?: boolean;
}

/** One figure of Inicio: what it is, how much, and what it is compared with. */
export function IndicatorCard({ label, value, detail, goalRatio = null, dimmed = false }: IndicatorCardProps) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="h-full min-w-0 rounded-box bg-card p-3.5 lg:p-4.5">
      <h2 id={id} className="text-[13px] text-muted-foreground">
        {label}
      </h2>
      <p
        className={cn(
          'mt-1 text-[22px] leading-7 font-semibold tabular-nums lg:text-2xl',
          (dimmed || value === null) && 'text-muted-foreground',
        )}
      >
        {value ?? 'Sin datos'}
      </p>
      {value !== null && (
        <>
          {goalRatio !== null && <GoalMeter label={label} ratio={goalRatio} />}
          <p className={cn('text-xs leading-[1.35] text-muted-foreground', goalRatio === null ? 'mt-[3px]' : 'mt-[7px]')}>
            {detail}
          </p>
        </>
      )}
    </section>
  );
}

/** The end of the track is the goal, so above it the bar is full and only the text says how much. */
function GoalMeter({ label, ratio }: { label: string; ratio: number }) {
  const percent = Math.round(ratio * 100);
  const filled = Math.min(percent, 100);
  return (
    <div
      role="meter"
      aria-label={`${label} contra la meta`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={filled}
      aria-valuetext={`${percent} % de la meta`}
      className="relative mt-[9px] h-1.5 rounded-[3px] bg-muted"
    >
      <div className="h-full rounded-[3px] bg-series" style={{ width: `${filled}%` }} />
      <div data-testid="goal-mark" className="absolute -top-[3px] right-0 h-3 w-0.5 bg-foreground" />
    </div>
  );
}
