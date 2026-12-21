import type { ReactNode } from 'react';

/** The heading of a screen: one per screen. */
export function ScreenTitle({ children }: { children: ReactNode }) {
  return <h1 className="font-display text-[30px] leading-tight font-normal lg:text-4xl">{children}</h1>;
}
