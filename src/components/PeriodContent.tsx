import type { ReactNode } from 'react';
import { cn } from 'cn';

interface PeriodContentProps {
  /** The answer that the children show, as `usePeriodData` gives it. */
  of: { key: string; waiting: boolean };
  className?: string;
  children: ReactNode;
}

/**
 * What a screen shows of its period. Another period mounts it again, so its charts do not repeat their
 * entrance. While the next one loads it is busy, and after 300 ms it dims, so its figures do not pass for the new ones.
 */
export function PeriodContent({ of: { key, waiting }, className, children }: PeriodContentProps) {
  return (
    <div
      key={key}
      aria-busy={waiting}
      // With reduced motion it dims in one step, after the same wait.
      className={cn(className, waiting && 'opacity-60 transition-opacity delay-300 duration-200 ease-tonalli motion-reduce:duration-0')}
    >
      {children}
    </div>
  );
}
