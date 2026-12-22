import { Link, Outlet, ScrollRestoration } from 'react-router';
import { cn } from 'cn';
import { useKeepPeriod } from '@/hooks/use-period';
import { AuthGate } from './AuthGate';
import { Logo } from './Logo';
import { Main } from './Main';
import { Navigation } from './Navigation';

/** "Jueves 17 de diciembre", "Jue 17 de diciembre" or "Jue 17 dic", without the comma of Intl. */
function formatToday(date: Date, weekday: 'long' | 'short', month: 'long' | 'short' = 'long'): string {
  const text = new Intl.DateTimeFormat('es-MX', {
    weekday,
    day: 'numeric',
    month,
    timeZone: 'America/Mexico_City',
  })
    .format(date)
    .replace(/[,.]/g, '');
  const short = month === 'short' ? text.replace(' de ', ' ') : text;
  return short.charAt(0).toUpperCase() + short.slice(1);
}

/*
 * What every screen shares: the header, the session check and the navigation. Layout from the
 * approved mockups: on mobile text sits 24 px from the screen edge (px-4 + px-2), cards 16 px (px-4).
 *
 * Navigation is fixed and exists only with a session, so the shell asks CSS whether it is there
 * (has-[nav]) and leaves room for it: under the content on mobile, at the left on desktop.
 * On mobile it also brings the profile button, which takes room from the date.
 */
export function AppShell() {
  const now = new Date();
  const keep = useKeepPeriod();
  return (
    <div
      className={cn(
        'group/shell relative mx-auto flex min-h-dvh max-w-xl flex-col px-4 pb-12 lg:max-w-5xl',
        // The height of the bar and 20 px more.
        'has-[nav]:pb-[calc(71px+max(8px,env(safe-area-inset-bottom)))]',
        // The 232 px sidebar and 40 px on each side.
        'lg:has-[nav]:max-w-7xl lg:has-[nav]:pr-10 lg:has-[nav]:pb-10 lg:has-[nav]:pl-68',
      )}
    >
      {/* The top padding, also in Navigation, never leaves the header under the status bar of an iPhone. */}
      <header className="flex items-center justify-between gap-4 px-2 pt-[max(44px,env(safe-area-inset-top))] pb-5 lg:group-has-[nav]/shell:pt-10">
        <Link
          to={keep('/')}
          viewTransition
          className={cn(
            'flex min-h-11 items-center gap-2 font-display text-[22px]',
            // On desktop the wordmark is the top of the sidebar, with the columns of its icons and labels.
            'lg:group-has-[nav]/shell:fixed lg:group-has-[nav]/shell:top-6.5 lg:group-has-[nav]/shell:left-7',
            'lg:group-has-[nav]/shell:z-20 lg:group-has-[nav]/shell:gap-3 lg:group-has-[nav]/shell:text-[26px]',
          )}
        >
          {/* The login has its own, large. */}
          <Logo className="h-5 group-has-[[data-login]]/shell:hidden lg:group-has-[nav]/shell:h-6 lg:group-has-[nav]/shell:w-5" />
          Tonalli
        </Link>
        <p className="text-[13px] text-muted-foreground max-lg:group-has-[nav]/shell:mr-12 lg:group-has-[nav]/shell:text-[15px]">
          {/*
            Each width shows the longest that fits in one line on the longest date of the year.
            A screen reader always gets the full one.
          */}
          <span aria-hidden="true" className="hidden group-has-[nav]/shell:max-[360px]:inline">
            {formatToday(now, 'short', 'short')}
          </span>
          <span
            aria-hidden="true"
            className={cn(
              'min-[360px]:hidden',
              'group-has-[nav]/shell:max-[360px]:hidden group-has-[nav]/shell:min-[360px]:max-lg:inline',
            )}
          >
            {formatToday(now, 'short')}
          </span>
          <span className="max-[360px]:sr-only group-has-[nav]/shell:max-lg:sr-only">{formatToday(now, 'long')}</span>
        </p>
      </header>
      <AuthGate>
        <Navigation />
        <Main>
          <Outlet />
        </Main>
      </AuthGate>
      {/* The page is what scrolls, so without this a section opens where the last one was. */}
      <ScrollRestoration />
    </div>
  );
}
