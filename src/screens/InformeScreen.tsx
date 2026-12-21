import { ChevronLeft } from 'lucide-react';
import { useEffect } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { getReport, type Report } from '@/api/report';
import { PeriodBar } from '@/components/PeriodBar';
import { ReportTable } from '@/components/ReportTable';
import { ScreenTitle } from '@/components/ScreenTitle';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Empty, EmptyContent, EmptyHeader, EmptyTitle } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { formatShortPastRange } from '@/dates';
import { usePeriod } from '@/hooks/use-period';
import { usePeriodData } from '@/hooks/use-period-data';
import { apiQuery, reportOrigin } from '@/period';

/** Not as wide as the screen at 1280 px: four columns of short figures. */
const cardClass = 'w-full max-w-2xl';

/** Informe: the 10 metrics of a period against the one before, in one table. */
export function InformeScreen() {
  const [period, setPeriod] = usePeriod();
  const { search } = useLocation();
  const back = reportOrigin(search);
  useCorrectOrigin(back.from);
  const { state, retry } = usePeriodData(() => getReport({ period }), apiQuery(period));

  return (
    <>
      <div className="flex flex-col items-start gap-1 px-2 lg:mb-2">
        <Button asChild variant="link" className="-ml-1 h-11 gap-1 px-1 text-[15px]">
          <Link to={back.to}>
            <ChevronLeft aria-hidden="true" />
            {back.name}
          </Link>
        </Button>
        <ScreenTitle>Informe</ScreenTitle>
      </div>
      <PeriodBar period={period} onChange={setPeriod} comparable={false} />
      {state.kind === 'loading' && <Loading />}
      {state.kind === 'error' && (
        <Empty role="alert">
          <EmptyHeader>
            <EmptyTitle>No se pudo cargar el informe</EmptyTitle>
          </EmptyHeader>
          <EmptyContent>
            <Button onClick={retry}>Reintentar</Button>
          </EmptyContent>
        </Empty>
      )}
      {state.kind === 'ready' && <Periods report={state.data} />}
    </>
  );
}

/** An unknown `de` is read as Cuerpo, and the address says so. */
function useCorrectOrigin(from: string) {
  const [params, setParams] = useSearchParams();
  const de = params.get('de');
  const wrong = de !== null && de !== from;
  useEffect(() => {
    if (!wrong) return;
    const next = new URLSearchParams(params);
    next.delete('de');
    setParams(next, { replace: true, preventScrollReset: true });
  }, [wrong, params, setParams]);
}

function Periods({ report }: { report: Report }) {
  const { before, now, asOf, kind } = report;
  return (
    <>
      <p className="px-2 text-[13px] leading-normal text-muted-foreground">
        {before.range && now.range
          ? (
            <>
              <span className="max-[374px]:block">Antes: {formatShortPastRange(before.range, asOf)}.</span>{' '}
              <span className="max-[374px]:block">Ahora: {formatShortPastRange(now.range, asOf)}.</span>
            </>
          )
          : 'Aún no hay una semana completa en este periodo.'}
      </p>
      <Card className={cardClass}>
        <CardContent className="flex flex-col gap-3">
          <ReportTable report={report} caption="Antes, ahora y cambio de cada dato" />
          <p className="text-xs leading-normal text-muted-foreground">
            {kind === 'first_last'
              ? 'Cada cifra es de una sola semana. Si un dato usa otras, lo dice bajo su nombre. El cambio de la grasa va en puntos porcentuales.'
              : 'Promedios de cada periodo. El cambio de la grasa va en puntos porcentuales.'}
          </p>
        </CardContent>
      </Card>
    </>
  );
}

function Loading() {
  return (
    <div role="status" className="flex flex-col gap-4">
      <span className="sr-only">Cargando el informe…</span>
      <Skeleton aria-hidden="true" className="mx-2 h-4 w-64" />
      <Card aria-hidden="true" className={cardClass}>
        <CardContent className="flex flex-col gap-3">
          {Array.from({ length: 10 }, (_, i) => (
            <Skeleton key={i} className="h-6" />
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
