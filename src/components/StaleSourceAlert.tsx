import { Link } from 'react-router';
import type { Home } from '@/api/home';
import { Alert, AlertTitle } from '@/components/ui/alert';
import { addDays, formatDay, inMexicoCity } from '@/dates';
import { useKeepPeriod } from '@/hooks/use-period';

type StaleSource = Home['staleSources'][number];

function message({ source, lastDataAt }: StaleSource, now: Date): string {
  // Hevy's last data is the last workout, which can be old only because of rest.
  if (source === 'hevy') return 'Hevy no se está sincronizando';
  if (lastDataAt === null) return 'Salud no manda datos';
  const last = inMexicoCity(new Date(lastDataAt));
  const today = inMexicoCity(now).day;
  const day =
    last.day === today ? 'hoy' : last.day === addDays(today, -1) ? 'ayer' : `el ${formatDay(last.day)}`;
  return `Salud no manda datos desde ${day} ${last.time.startsWith('1:') ? 'a la' : 'a las'} ${last.time}`;
}

/** Says that a source is behind and leads to Ajustes, where the sources are. */
export function StaleSourceAlert({ source, now = new Date() }: { source: StaleSource; now?: Date }) {
  const keep = useKeepPeriod();
  return (
    // It is there from the start and nothing is urgent, so it does not interrupt a screen reader.
    <Alert role="status" className="border-transparent bg-warning-surface text-foreground lg:max-w-lg [&>svg]:text-warning-foreground">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <path d="M12 8v5M12 16h.01" />
        <circle cx="12" cy="12" r="9" />
      </svg>
      <AlertTitle className="line-clamp-none">
        {/* The link covers the whole alert. */}
        <Link to={keep('/ajustes')} className="after:absolute after:inset-0">
          {message(source, now)}
        </Link>
      </AlertTitle>
    </Alert>
  );
}
