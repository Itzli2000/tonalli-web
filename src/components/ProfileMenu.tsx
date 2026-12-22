import { useRef, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { cn } from 'cn';
import { ChevronRight, LogOut } from 'lucide-react';
import { getDataSummary } from '@/api/data-summary';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { SidebarMenuButton } from '@/components/ui/sidebar';
import { formatPastDay } from '@/dates';
import { useKeepPeriod } from '@/hooks/use-period';
import { usePeriodData } from '@/hooks/use-period-data';
import { useWideScreen } from '@/hooks/use-wide-screen';
import { todayInMexicoCity } from '@/period';
import { useMe, useSignOut } from './AuthGate';
import { DataSummaryList } from './DataSummaryList';
import { SkeletonText } from './SkeletonText';
import { ThemePicker } from './ThemePicker';

const TITLE = 'Tu perfil';

/**
 * The button of the profile and its menu: a popover from lg and a sheet below it. Each one has its own
 * state, so crossing lg closes the menu.
 */
export function ProfileMenu(): ReactNode {
  return useWideScreen() ? <ProfilePopover /> : <ProfileSheet />;
}

function ProfilePopover() {
  const { email } = useMe();
  const [open, setOpen] = useOpenOnThisScreen();
  const button = useRef<HTMLButtonElement>(null);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <SidebarMenuButton
          ref={button}
          size="lg"
          aria-label={`${TITLE}, ${email}`}
          className={cn(
            'group/profile px-1.5 text-[13px] text-foreground data-[state=open]:bg-sidebar-accent',
            // The email keeps its color: blue in the sidebar is the current section.
            'hover:text-foreground active:text-foreground data-[state=open]:hover:text-foreground',
          )}
        >
          <Initial className="group-data-[state=open]/profile:*:bg-card" />
          <span>{email}</span>
        </SidebarMenuButton>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="start"
        sideOffset={8}
        collisionPadding={16}
        aria-label={TITLE}
        onOpenAutoFocus={focusMenu}
        // After a click outside, Radix leaves the focus where it fell. When it fell on nothing, it comes back here.
        onCloseAutoFocus={() => {
          if (document.activeElement === document.body) button.current?.focus();
        }}
        className="max-h-(--radix-popover-content-available-height) w-92 overflow-y-auto rounded-lg border-border p-5 shadow-lg"
      >
        <MenuContent onClose={() => setOpen(false)} />
      </PopoverContent>
    </Popover>
  );
}

function ProfileSheet() {
  const { email } = useMe();
  const [open, setOpen] = useOpenOnThisScreen();
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          aria-label={`${TITLE}, ${email}`}
          className="group/profile size-11 rounded-full p-0 hover:bg-transparent dark:hover:bg-transparent"
        >
          <Initial className="size-9 group-data-[state=open]/profile:ring-2 group-data-[state=open]/profile:ring-link" />
        </Button>
      </SheetTrigger>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        aria-describedby={undefined}
        onOpenAutoFocus={focusMenu}
        className={cn(
          'max-h-[calc(100dvh-40px)] overflow-y-auto rounded-t-[20px] border-t-0 bg-popover px-6 pt-6 outline-none',
          'pb-[max(20px,env(safe-area-inset-bottom))]',
        )}
      >
        <SheetTitle className="sr-only">{TITLE}</SheetTitle>
        {/* For a touch screen reader, which has no Escape. The keyboard skips it: its focus could not be seen. */}
        <SheetClose tabIndex={-1} className="sr-only">
          Cerrar
        </SheetClose>
        <MenuContent onClose={() => setOpen(false)} />
      </SheetContent>
    </Sheet>
  );
}

/** The same in the popover and in the sheet. It exists only while the menu is open, so each opening asks for the summary. */
function MenuContent({ onClose }: { onClose: () => void }) {
  const { email } = useMe();
  const signOut = useSignOut();
  const keep = useKeepPeriod();
  const { state, retry } = usePeriodData(getDataSummary, 'data');
  const content = useRef<HTMLDivElement>(null);
  const firstDay = state.kind === 'ready' ? state.data.firstDay : null;

  function retryFromMenu() {
    // "Reintentar" goes away: without this, the focus would leave the menu with it.
    content.current?.closest<HTMLElement>('[role=dialog]')?.focus();
    retry();
  }

  return (
    <div ref={content} className="mx-auto flex w-full max-w-xl flex-col">
      <div className="flex items-center gap-3 pb-4">
        <Initial className="size-11 *:text-lg" />
        <div className="min-w-0">
          <p className="truncate text-[15px] font-medium">{email}</p>
          <div className="text-[13px] leading-normal text-muted-foreground">
            {state.kind === 'loading' && <SkeletonText text="Datos desde el 0 de agosto de 0000" />}
            {firstDay !== null && `Datos desde el ${formatPastDay(firstDay, todayInMexicoCity())}`}
          </div>
        </div>
      </div>
      <DataSummaryList state={state} onRetry={retryFromMenu} />
      {state.kind !== 'error' && (
        <Button asChild variant="link" className="self-start px-0 has-[>svg]:px-0">
          {/* It closes the menu itself: from Ajustes there is no change of screen. */}
          <Link to={keep('/ajustes')} onClick={onClose}>
            Administrar o borrar en Ajustes
            <ChevronRight aria-hidden="true" />
          </Link>
        </Button>
      )}
      <div className="border-t border-border pt-4 pb-2">
        <ThemePicker />
      </div>
      <Button variant="ghost" className="-ml-3 self-start" onClick={signOut}>
        <LogOut aria-hidden="true" className="size-4.5 text-muted-foreground" />
        Cerrar sesión
      </Button>
    </div>
  );
}

/** The circle with the first letter of the email. */
function Initial({ className }: { className?: string }) {
  return (
    <Avatar aria-hidden="true" className={className}>
      <AvatarFallback className="bg-sidebar-accent text-[15px] font-semibold text-link">
        {useMe().email.charAt(0).toUpperCase()}
      </AvatarFallback>
    </Avatar>
  );
}

/** Whether a menu is open. It closes on a change of screen, also with the browser's back button. */
function useOpenOnThisScreen() {
  const { pathname } = useLocation();
  const [openedAt, setOpenedAt] = useState<string | null>(null);
  if (openedAt !== null && openedAt !== pathname) setOpenedAt(null);
  return [openedAt !== null, (open: boolean) => setOpenedAt(open ? pathname : null)] as const;
}

/** The focus goes to the menu itself: on its first button, Enter would sign out. */
function focusMenu(event: Event) {
  event.preventDefault();
  (event.currentTarget as HTMLElement).focus();
}
