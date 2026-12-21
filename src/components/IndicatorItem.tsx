import type { ReactNode } from 'react';
import { cn } from 'cn';
import { Item, ItemActions, ItemContent, ItemDescription, ItemFooter, ItemGroup, ItemTitle } from '@/components/ui/item';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';

interface IndicatorItemProps {
  label: string;
  /** Already written for people; null means no data. */
  value: string | null;
  unit?: string;
  detail: string;
  /** Value divided by goal: 1 is the goal. Without it there is no meter. */
  goalRatio?: number | null;
  /** For a figure that is not recent. */
  dimmed?: boolean;
  /** Whether the meter grows from zero. */
  animate?: boolean;
}

/** Rows with thin rules between them; five columns with vertical rules when they fit. */
export function IndicatorGroup(props: { 'aria-label'?: string; 'aria-hidden'?: boolean; children: ReactNode }) {
  return <ItemGroup className="xl:grid xl:grid-cols-5" {...props} />;
}

/*
 * A row has the name and its detail at the left, the figure at the right and the meter under them.
 * As a column (xl) the order is name, figure, meter and detail, so ItemContent steps aside.
 */
const itemClass = cn(
  'min-h-17.25 rounded-none border-0 border-b border-border px-0 first:border-t',
  'xl:flex-col xl:flex-nowrap xl:items-start xl:gap-2 xl:border-b-0 xl:py-0.5 xl:pr-4 xl:pl-5 xl:not-last:border-r xl:first:border-t-0 xl:first:pl-0 xl:last:pr-0',
);
const contentClass = 'xl:contents';
const figureClass = 'xl:order-1 xl:-mt-1';
const meterClass = 'xl:order-2 xl:basis-auto xl:self-stretch';
const detailClass = 'text-xs xl:order-3';

/** One figure of Inicio: what it is, how much, and what it is compared with. */
export function IndicatorItem({ label, value, unit, detail, goalRatio = null, dimmed = false, animate = false }: IndicatorItemProps) {
  const percent = goalRatio === null ? null : Math.round(goalRatio * 100);
  return (
    <Item role="listitem" size="sm" className={itemClass}>
      <ItemContent className={contentClass}>
        <ItemTitle className="text-[15px] font-normal xl:text-[13px] xl:text-muted-foreground">{label}</ItemTitle>
        {value !== null && <ItemDescription className={detailClass}>{detail}</ItemDescription>}
      </ItemContent>
      <ItemActions className={figureClass}>
        <p
          className={cn(
            'text-[22px] leading-7 font-semibold tabular-nums xl:text-2xl',
            (dimmed || value === null) && 'text-muted-foreground',
          )}
        >
          {value ?? 'Sin datos'}
          {value !== null && unit && <span className="ml-0.5 text-sm font-normal text-muted-foreground"> {unit}</span>}
        </p>
      </ItemActions>
      {value !== null && percent !== null && (
        <ItemFooter className={meterClass}>
          {/* The full bar is the goal, so above it only the text says how much. */}
          <Progress
            aria-label={`${label} contra la meta`}
            value={Math.min(percent, 100)}
            getValueLabel={() => `${percent} % de la meta`}
            className={animate ? '*:data-[slot=progress-indicator]:motion-safe:animate-fill' : undefined}
          />
        </ItemFooter>
      )}
    </Item>
  );
}

/** The place of an indicator while it loads, with the same height. */
export function IndicatorSkeleton({ meter }: { meter: boolean }) {
  return (
    <Item size="sm" className={itemClass}>
      <ItemContent className={contentClass}>
        <Skeleton className="h-5 w-20 xl:h-4.5" />
        <Skeleton className={cn('h-4.5 w-36 xl:h-8', detailClass)} />
      </ItemContent>
      <ItemActions className={figureClass}>
        <Skeleton className="h-7 w-24" />
      </ItemActions>
      {meter && (
        <ItemFooter className={meterClass}>
          <Skeleton className="h-2 w-full" />
        </ItemFooter>
      )}
    </Item>
  );
}
