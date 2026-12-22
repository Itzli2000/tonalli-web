import type { DataSummary } from '@/api/data-summary';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { formatShortPastDay, formatShortPastRange } from '@/dates';
import type { PeriodData } from '@/hooks/use-period-data';
import { whole } from '@/numbers';
import { todayInMexicoCity } from '@/period';
import { SOURCE_NAMES } from '@/source-names';

type SourceSummary = DataSummary['sources'][number];

/** What each source stores, and the name of one and of many in its count. */
const STORED: Record<SourceSummary['source'], { what: string; one: string; many: string }> = {
  health: { what: 'Actividad, sueño, corazón y peso', one: 'día', many: 'días' },
  hevy: { what: 'Entrenos con sus series', one: 'entreno', many: 'entrenos' },
  renpho: { what: 'Composición corporal', one: 'pesaje', many: 'pesajes' },
};

/** What is stored of each source, with its first and last day and how much. */
export function DataSummaryList({ state, onRetry }: { state: PeriodData<DataSummary>; onRetry: () => void }) {
  if (state.kind === 'loading') return <LoadingRows />;
  if (state.kind === 'error') {
    return (
      <div className="flex flex-col items-start gap-3 border-t border-border py-4">
        <p role="alert" className="text-sm text-muted-foreground">
          No se pudieron cargar tus datos
        </p>
        <Button variant="outline" onClick={onRetry}>
          Reintentar
        </Button>
      </div>
    );
  }
  const today = todayInMexicoCity();
  return (
    <ul>
      {state.data.sources.map((source) => (
        <SourceRow key={source.source} summary={source} today={today} />
      ))}
    </ul>
  );
}

function SourceRow({ summary: { source, count, firstDay, lastDay }, today }: { summary: SourceSummary; today: string }) {
  const { what, one, many } = STORED[source];
  const hasData = firstDay !== null && lastDay !== null;
  return (
    <li className="flex items-center justify-between gap-4 border-t border-border py-3">
      <div className="min-w-0">
        <p className="text-[15px] font-medium">{SOURCE_NAMES[source]}</p>
        <p className="text-[13px] leading-normal text-muted-foreground">{what}</p>
        <p className="text-[13px] leading-normal text-muted-foreground">
          {hasData ? formatDays(firstDay, lastDay, today) : 'Aún no hay datos'}
        </p>
      </div>
      {hasData && (
        <p className="whitespace-nowrap tabular-nums">
          <span className="text-[22px] font-semibold">{whole.format(count)}</span>{' '}
          <span className="text-[13px] text-muted-foreground">{count === 1 ? one : many}</span>
        </p>
      )}
    </li>
  );
}

const formatDays = (from: string, to: string, today: string) =>
  from === to ? formatShortPastDay(from, today) : formatShortPastRange({ from, to }, today);

/** As high as the rows, so the menu does not jump when they arrive. */
function LoadingRows() {
  return (
    <div role="status" aria-label="Cargando tus datos">
      <ul aria-hidden="true">
        {Object.keys(STORED).map((source) => (
          <li key={source} className="flex h-[86.5px] items-center justify-between border-t border-border">
            <div className="flex flex-col gap-2">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-3.5 w-44" />
              <Skeleton className="h-3.5 w-36" />
            </div>
            <Skeleton className="h-6 w-20" />
          </li>
        ))}
      </ul>
    </div>
  );
}
