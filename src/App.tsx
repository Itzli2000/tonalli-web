import { AuthGate } from './components/AuthGate';
import { HealthStatus } from './components/HealthStatus';
import { HevySettings } from './components/HevySettings';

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
 * Layout from the approved mockups: text sits 24 px from the screen edge (px-4 + px-2),
 * cards 16 px (px-4). The bottom bar and the other screens come with their milestones.
 */
export function App() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col px-4 pb-12">
      <header className="flex items-baseline justify-between gap-4 px-2 pt-14 pb-8">
        <h1 className="font-display text-[22px] font-normal">Tonalli</h1>
        <p className="text-[13px] text-muted-foreground">{formatToday(new Date())}</p>
      </header>
      <main className="flex flex-col gap-4">
        <AuthGate>
          <div className="flex flex-col gap-2 px-2">
            <h2 className="font-display text-[30px] leading-tight font-normal">Ajustes</h2>
            <HealthStatus />
          </div>
          <HevySettings />
        </AuthGate>
      </main>
    </div>
  );
}
