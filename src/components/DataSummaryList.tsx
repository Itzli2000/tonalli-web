import type { ReactNode } from 'react';
import type { DataSummary } from '@/api/data-summary';
import { Button } from '@/components/ui/button';
import { formatShortPastDay, formatShortPastRange } from '@/dates';
import type { PeriodData } from '@/hooks/use-period-data';
import { whole } from '@/numbers';
import { todayInMexicoCity } from '@/period';
import { SOURCE_NAMES } from '@/source-names';
import { SkeletonText } from './SkeletonText';

type SourceSummary = DataSummary['sources'][number];

/** What each source stores, and the name of one and of many in its count. */
const STORED: Record<SourceSummary['source'], { what: string; one: string; many: string }> = {
  health: { what: 'Actividad, sueño, corazón y peso', one: 'día', many: 'días' },
  hevy: { what: 'Entrenos con sus series', one: 'entreno', many: 'entrenos' },
  renpho: { what: 'Composición corporal', one: 'pesaje', many: 'pesajes' },
};

const SOURCES = Object.keys(STORED) as SourceSummary['source'][];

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
    <Row
      name={SOURCE_NAMES[source]}
      what={what}
      days={hasData ? formatDays(firstDay, lastDay, today) : 'Aún no hay datos'}
      count={hasData ? whole.format(count) : null}
      unit={count === 1 ? one : many}
    />
  );
}

interface RowProps {
  name: ReactNode;
  what: ReactNode;
  days: ReactNode;
  /** Without it there is no figure. */
  count: ReactNode;
  unit: ReactNode;
}

/** The markup of a row, the same for the data and for its skeleton. */
function Row({ name, what, days, count, unit }: RowProps) {
  return (
    <li className="flex items-center justify-between gap-4 border-t border-border py-3">
      <div className="min-w-0">
        <div className="text-[15px] font-medium">{name}</div>
        <div className="text-[13px] leading-normal text-muted-foreground">{what}</div>
        <div className="text-[13px] leading-normal text-muted-foreground">{days}</div>
      </div>
      {count !== null && (
        <div className="whitespace-nowrap tabular-nums">
          <span className="text-[22px] font-semibold">{count}</span>{' '}
          <span className="text-[13px] text-muted-foreground">{unit}</span>
        </div>
      )}
    </li>
  );
}

const formatDays = (from: string, to: string, today: string) =>
  from === to ? formatShortPastDay(from, today) : formatShortPastRange({ from, to }, today);

/** As high as the rows, so the menu does not jump when they arrive. The days and the count have a usual length. */
function LoadingRows() {
  return (
    <div role="status" aria-label="Cargando tus datos">
      <ul aria-hidden="true">
        {SOURCES.map((source) => (
          <Row
            key={source}
            name={<SkeletonText text={SOURCE_NAMES[source]} />}
            what={<SkeletonText text={STORED[source].what} />}
            days={<SkeletonText text="00 ago 0000 al 00 ago" />}
            count={<SkeletonText text="000" />}
            unit={<SkeletonText text={STORED[source].many} />}
          />
        ))}
      </ul>
    </div>
  );
}
