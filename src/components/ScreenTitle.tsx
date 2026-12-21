import type { ReactNode, Ref } from 'react';

/** The heading of a screen: one per screen. With `ref` it can receive the focus, but not with the keyboard. */
export function ScreenTitle({ children, ref }: { children: ReactNode; ref?: Ref<HTMLHeadingElement> }) {
  return (
    <h1 ref={ref} tabIndex={ref ? -1 : undefined} className="font-display text-[30px] leading-tight font-normal outline-none lg:text-4xl">
      {children}
    </h1>
  );
}
