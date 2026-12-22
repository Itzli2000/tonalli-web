import type { ReactNode } from 'react';
import { matchPath, NavLink, useLocation } from 'react-router';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarMenu, SidebarMenuButton, SidebarMenuItem,
} from '@/components/ui/sidebar';
import { useKeepPeriod } from '@/hooks/use-period';
import { useWideScreen } from '@/hooks/use-wide-screen';
import { ProfileMenu } from './ProfileMenu';

interface Section {
  label: string;
  /** What goes inside the 24 by 24 icon. */
  icon: ReactNode;
  to: string;
}

const SECTIONS: Section[] = [
  { label: 'Inicio', to: '/', icon: <><circle cx="12" cy="12" r="4" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /></> },
  { label: 'Cuerpo', to: '/cuerpo', icon: <><path d="M4 18c2-6 14-6 16 0" /><circle cx="12" cy="8" r="3" /></> },
  { label: 'Actividad', to: '/actividad', icon: <path d="M3 12h4l3-7 4 14 3-7h4" /> },
  { label: 'Entrenos', to: '/entrenos', icon: <path d="M6 8v8M18 8v8M3 10v4M21 10v4M6 12h12" /> },
  {
    label: 'Ajustes',
    to: '/ajustes',
    icon: <><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></>,
  },
];

/**
 * The sections of the app and the profile: a sidebar from lg; below it, a bar at the bottom and a button
 * at the top right. AppShell leaves room for them.
 */
export function Navigation() {
  if (useWideScreen()) return <DesktopSidebar />;
  return (
    <>
      {/* Next to the date of AppShell's header, with its padding: the circle ends 24 px from the edge. */}
      <div className="absolute top-[max(44px,env(safe-area-inset-top))] right-5">
        <ProfileMenu />
      </div>
      <BottomBar />
    </>
  );
}

/** The wordmark above the sections is the one of AppShell's header. */
function DesktopSidebar() {
  const { pathname } = useLocation();
  const keep = useKeepPeriod();
  return (
    <Sidebar className="fixed inset-y-0 left-0 z-10 w-58 border-r border-sidebar-border pt-21">
      <SidebarContent>
        <SidebarGroup className="px-4">
          <nav aria-label="Secciones">
            <SidebarMenu>
              {SECTIONS.map((section) => (
                <SidebarMenuItem key={section.label}>
                  <SidebarMenuButton
                    {...linkTo(section, keep)}
                    // A screen inside a section, as an exercise in Entrenos, also marks it.
                    isActive={matchPath({ path: section.to, end: section.to === '/' }, pathname) !== null}
                    className="h-11 gap-3 px-3 text-[15px] data-[active=true]:font-semibold [&>svg]:size-5"
                  />
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </nav>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="mx-4 border-t border-sidebar-border px-0 py-3">
        <ProfileMenu />
      </SidebarFooter>
    </Sidebar>
  );
}

/** shadcn has no bottom bar, so this one is ours, made of its buttons. */
function BottomBar() {
  const keep = useKeepPeriod();
  return (
    <nav
      aria-label="Secciones"
      className={cn(
        'fixed inset-x-0 bottom-0 z-10 border-t border-border bg-card/94 px-2 pt-1.5 backdrop-blur-md',
        // Keeps the first and last labels 24 px from the edge; narrower phones need the room.
        'min-[375px]:px-5',
        // Under the labels, only the room of the iPhone's home indicator, or 8 px without it.
        'pb-[max(8px,env(safe-area-inset-bottom))]',
      )}
    >
      <ul className="mx-auto flex max-w-xl">
        {SECTIONS.map((section) => (
          <li key={section.label} className="min-w-11 flex-1">
            <Button
              {...linkTo(section, keep)}
              variant="ghost"
              className={cn(
                'w-full flex-col gap-1 px-0 text-[11px] leading-3.5 font-normal text-muted-foreground',
                'aria-[current=page]:font-semibold aria-[current=page]:text-link has-[>svg]:px-0',
              )}
            />
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** What both layouts give their button: a link around the icon and the name of the section. */
function linkTo({ label, icon, to }: Section, keep: ReturnType<typeof useKeepPeriod>) {
  return {
    asChild: true,
    children: (
      <NavLink to={keep(to)} viewTransition>
        {/* The size of the bar; the sidebar sets its own. */}
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true" className="size-5.5">
          {icon}
        </svg>
        {label}
      </NavLink>
    ),
  };
}
