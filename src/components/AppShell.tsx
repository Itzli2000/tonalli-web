import { Link, Outlet } from 'react-router';
import { AuthGate } from './AuthGate';

/** "Jueves 17 de diciembre", as in the mockups (Intl adds a comma after the weekday). */
function formatToday(date: Date): string {
  const text = new Intl.DateTimeFormat('es-MX', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'America/Mexico_City',
  })
    .format(date)
    .replace(',', '');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/*
 * What every screen shares: the header and the session check. Layout from the approved mockups:
 * text sits 24 px from the screen edge (px-4 + px-2), cards 16 px (px-4). The bottom bar and the
 * sidebar come with the second screen of data (M6a, Task 10).
 */
export function AppShell() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col px-4 pb-12 lg:max-w-5xl">
      <header className="flex items-center justify-between gap-4 px-2 pt-11 pb-5">
        <Link to="/" className="flex min-h-11 items-center font-display text-[22px]">
          Tonalli
        </Link>
        <p className="text-[13px] text-muted-foreground">{formatToday(new Date())}</p>
      </header>
      <main className="flex flex-col gap-4">
        <AuthGate>
          <Outlet />
        </AuthGate>
      </main>
    </div>
  );
}
