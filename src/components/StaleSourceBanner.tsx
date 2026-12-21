import { Link } from 'react-router';
import type { Home } from '@/api/home';
import { addDays, formatDay, inMexicoCity } from '@/dates';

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
export function StaleSourceBanner({ source, now = new Date() }: { source: StaleSource; now?: Date }) {
  return (
    <Link
      to="/ajustes"
      className="flex min-h-11 items-center gap-2 rounded-xl bg-warning-surface px-3.5 py-2 text-[13px] text-foreground"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        aria-hidden="true"
        className="size-4 shrink-0 text-warning-foreground"
      >
        <path d="M12 8v5M12 16h.01" />
        <circle cx="12" cy="12" r="9" />
      </svg>
      {message(source, now)}
    </Link>
  );
}
