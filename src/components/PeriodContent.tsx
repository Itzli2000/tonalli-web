import type { ReactNode } from 'react';
import { cn } from 'cn';
import { WAITING_CLASS } from './waiting-class';

interface PeriodContentProps {
  /** The answer that the children show, as `usePeriodData` gives it. */
  of: { key: string; waiting: boolean };
  className?: string;
  children: ReactNode;
}

/**
 * What a screen shows of its period. Another period mounts it again, so its charts do not repeat their
 * entrance. While the next one loads it is busy, and it dims.
 */
export function PeriodContent({ of: { key, waiting }, className, children }: PeriodContentProps) {
  return (
    <div
      key={key}
      aria-busy={waiting}
      className={cn(className, waiting && WAITING_CLASS)}
    >
      {children}
    </div>
  );
}
