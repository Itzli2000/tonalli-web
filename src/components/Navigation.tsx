import type { ReactNode } from 'react';
import { matchPath, NavLink, useLocation } from 'react-router';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarMenu, SidebarMenuButton, SidebarMenuItem,
} from '@/components/ui/sidebar';
import { useWideScreen } from '@/hooks/use-wide-screen';

interface Section {
  label: string;
  /** What goes inside the 24 by 24 icon. */
  icon: ReactNode;
  /** Without an address the section is dimmed and is not a link. */
  to?: string;
}

const SECTIONS: Section[] = [
  { label: 'Inicio', to: '/', icon: <><circle cx="12" cy="12" r="4" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /></> },
  { label: 'Cuerpo', to: '/cuerpo', icon: <><path d="M4 18c2-6 14-6 16 0" /><circle cx="12" cy="8" r="3" /></> },
  { label: 'Actividad', to: '/actividad', icon: <path d="M3 12h4l3-7 4 14 3-7h4" /> },
  { label: 'Entrenos', icon: <path d="M6 8v8M18 8v8M3 10v4M21 10v4M6 12h12" /> },
  {
    label: 'Ajustes',
    to: '/ajustes',
    icon: <><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></>,
  },
];

/** The sections of the app: a sidebar from lg and a bar at the bottom below it. AppShell leaves room for them. */
export function Navigation() {
  return useWideScreen() ? <DesktopSidebar /> : <BottomBar />;
}

/** The wordmark above the sections is the one of AppShell's header. */
function DesktopSidebar() {
  const { pathname } = useLocation();
  return (
    <Sidebar className="fixed inset-y-0 left-0 z-10 w-58 border-r border-sidebar-border pt-21">
      <SidebarContent>
        <SidebarGroup className="px-4">
          <nav aria-label="Secciones">
            <SidebarMenu>
              {SECTIONS.map((section) => (
                <SidebarMenuItem key={section.label}>
                  <SidebarMenuButton
                    {...linkOrDisabled(section)}
                    isActive={section.to !== undefined && matchPath(section.to, pathname) !== null}
                    className="h-11 gap-3 px-3 text-[15px] disabled:opacity-42 data-[active=true]:font-semibold [&>svg]:size-5"
                  />
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </nav>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}

/** shadcn has no bottom bar, so this one is ours, made of its buttons. */
function BottomBar() {
  return (
    <nav
      aria-label="Secciones"
      className={cn(
        'fixed inset-x-0 bottom-0 z-10 border-t border-border bg-card/94 px-2 pt-1.5 backdrop-blur-md',
        // Keeps the first and last labels 24 px from the edge; narrower phones need the room.
        'min-[375px]:px-5',
        // 96 px as in the mockup; more when the iPhone's home indicator needs over 20 px.
        'h-[calc(76px+max(20px,env(safe-area-inset-bottom)))]',
      )}
    >
      <ul className="mx-auto flex max-w-xl">
        {SECTIONS.map((section) => (
          <li key={section.label} className="min-w-11 flex-1">
            <Button
              {...linkOrDisabled(section)}
              variant="ghost"
              className={cn(
                'w-full flex-col gap-1 px-0 text-[11px] leading-3.5 font-normal text-muted-foreground disabled:opacity-42',
                'aria-[current=page]:font-semibold aria-[current=page]:text-link has-[>svg]:px-0',
              )}
            />
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** What both layouts give their button: a link around the section, or a disabled button when there is no address. */
function linkOrDisabled({ label, icon, to }: Section) {
  const content = (
    <>
      {/* The size of the bar; the sidebar sets its own. */}
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true" className="size-5.5">
        {icon}
      </svg>
      {label}
    </>
  );
  return to === undefined
    ? { disabled: true, children: content }
    : { asChild: true, children: <NavLink to={to} viewTransition>{content}</NavLink> };
}
