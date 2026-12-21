import type { ReactNode } from 'react';
import { NavLink } from 'react-router';
import { cn } from 'cn';

interface Section {
  label: string;
  /** What goes inside the 24 by 24 icon. */
  icon: ReactNode;
  /** Without an address the section says "Próximamente" and is not a link. */
  to?: string;
}

const SECTIONS: Section[] = [
  { label: 'Inicio', to: '/', icon: <><circle cx="12" cy="12" r="4" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /></> },
  { label: 'Cuerpo', icon: <><path d="M4 18c2-6 14-6 16 0" /><circle cx="12" cy="8" r="3" /></> },
  { label: 'Actividad', icon: <path d="M3 12h4l3-7 4 14 3-7h4" /> },
  { label: 'Entrenos', icon: <path d="M6 8v8M18 8v8M3 10v4M21 10v4M6 12h12" /> },
  {
    label: 'Ajustes',
    to: '/ajustes',
    icon: <><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></>,
  },
];

const itemClass = cn(
  'flex min-h-11 flex-col items-center gap-1 rounded-field text-[11px] leading-3.5 text-muted-foreground',
  'lg:flex-row lg:gap-1.5 lg:pr-2 lg:pl-3 lg:text-[15px]',
);

/**
 * The sections of the app: a bar at the bottom of the screen, and from lg a sidebar. It is one
 * element with two layouts, so there is never a second, hidden navigation. AppShell leaves room for it.
 */
export function Navigation() {
  return (
    <nav
      aria-label="Secciones"
      className={cn(
        'fixed inset-x-0 bottom-0 z-10 border-t border-border bg-card/94 px-2 pt-2 backdrop-blur-md dark:bg-background/94',
        // Keeps the first and last labels 24 px from the edge; narrower phones need the room.
        'min-[375px]:px-5',
        // 96 px as in the mockup; more when the iPhone's home indicator needs over 20 px.
        'h-[calc(76px+max(20px,env(safe-area-inset-bottom)))]',
        'lg:top-0 lg:right-auto lg:h-auto lg:w-58 lg:border-t-0 lg:border-r lg:bg-card lg:px-4 lg:pt-23 lg:dark:bg-card',
      )}
    >
      <ul className="mx-auto flex max-w-xl lg:flex-col lg:gap-1">
        {SECTIONS.map(({ label, icon, to }) => (
          // Each item takes its text and an equal share of what is left, so three "Próximamente" in a row do not touch.
          <li key={label} className="min-w-11 grow lg:grow-0">
            {to ? (
              <NavLink
                to={to}
                // The page is what scrolls, so without this a section opens where the last one was.
                onClick={() => window.scrollTo(0, 0)}
                className={({ isActive }) =>
                  cn(itemClass, isActive ? 'font-semibold text-link lg:bg-nav-active' : 'hover:text-foreground')
                }
              >
                <Icon>{icon}</Icon>
                {label}
              </NavLink>
            ) : (
              <span className={itemClass}>
                <Icon className="opacity-50">{icon}</Icon>
                {label}
                <small className="-mt-[3px] text-[11px] leading-[13px] tracking-[-0.02em] lg:mt-0 lg:ml-auto">
                  Próximamente
                </small>
              </span>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Icon({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
      className={cn('size-5.5 shrink-0 lg:mr-1.5 lg:size-5', className)}
    >
      {children}
    </svg>
  );
}
