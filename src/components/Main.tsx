import type { ReactNode } from 'react';

/** The content of the page, without the header and the navigation. */
export function Main({ children }: { children: ReactNode }) {
  return <main className="flex flex-col gap-4">{children}</main>;
}
