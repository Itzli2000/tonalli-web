import { ChevronLeft } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { getReport, type Report } from '@/api/report';
import { getStages, type Stage } from '@/api/stages';
import { PeriodBar } from '@/components/PeriodBar';
import { ReportTable } from '@/components/ReportTable';
import { ScreenTitle } from '@/components/ScreenTitle';
import { StagePicker } from '@/components/StagePicker';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { formatShortPastRange, inMexicoCity } from '@/dates';
import { useKeepPeriod, usePeriod } from '@/hooks/use-period';
import { usePeriodData } from '@/hooks/use-period-data';
import { apiQuery, FIRST_WEEK, readPeriod, readStages, readView, reportOrigin, writePeriod, writeStages, type ReportView, type StageChoice } from '@/period';

/** Not as wide as the screen at 1280 px: four columns of short figures. */
const cardClass = 'w-full max-w-2xl';

/** "Back" leaves the screen instead of undoing choices, and the page does not jump. */
const IN_PLACE = { replace: true, preventScrollReset: true };

/** Informe: the 13 metrics of a period against the one before, or of two stages, in one table. */
export function InformeScreen() {
  const [params, setParams] = useSearchParams();
  const { search } = useLocation();
  const back = reportOrigin(search);
  useCorrectOrigin(back.from);
  const view = readView(params);
  const periodsItem = useRef<HTMLButtonElement>(null);

  function changeView(next: ReportView) {
    const address = new URLSearchParams(params);
    if (next === 'etapas') address.set('vista', 'etapas');
    else ['vista', 'ahora', 'antes'].forEach((name) => address.delete(name));
    setParams(address, IN_PLACE);
  }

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
      <ToggleGroup
        type="single"
        variant="outline"
        aria-label="Comparar"
        value={view}
        // One is always chosen: tapping it again leaves it.
        onValueChange={(value) => (value === 'periodos' || value === 'etapas') && changeView(value)}
        className="mx-2 w-fit"
      >
        <ToggleGroupItem ref={periodsItem} value="periodos" className="h-11 px-4 text-[15px] font-normal">Periodos</ToggleGroupItem>
        <ToggleGroupItem value="etapas" className="h-11 px-4 text-[15px] font-normal">Etapas</ToggleGroupItem>
      </ToggleGroup>
      {view === 'periodos' ? <PeriodsView /> : <StagesView onLeave={() => periodsItem.current?.focus({ preventScroll: true })} />}
    </>
  );
}

function PeriodsView() {
  const [period, setPeriod] = usePeriod();
  const { state, retry } = usePeriodData(() => getReport({ period }), apiQuery(period));
  return (
    <>
      <PeriodBar period={period} onChange={setPeriod} comparable={false} />
      {state.kind === 'loading' && <Loading />}
      {state.kind === 'error' && <Failed retry={retry} />}
      {state.kind === 'ready' && <Periods report={state.data} />}
    </>
  );
}

function Failed({ retry, what = 'el informe' }: { retry: () => void; what?: string }) {
  return (
    <Empty role="alert">
      <EmptyHeader>
        <EmptyTitle>No se pudo cargar {what}</EmptyTitle>
      </EmptyHeader>
      <EmptyContent>
        <Button onClick={retry}>Reintentar</Button>
      </EmptyContent>
    </Empty>
  );
}

/** `onLeave` runs when a link of the view leaves it: the link goes away, so the focus must move. */
function StagesView({ onLeave }: { onLeave: () => void }) {
  const [today] = useState(() => inMexicoCity(new Date()).day);
  const { state, retry } = usePeriodData(getStages, 'stages');
  if (state.kind === 'loading') return <Loading />;
  if (state.kind === 'error') return <Failed retry={retry} what="tus etapas" />;
  return state.data.length === 0 ? <NoStages /> : <Stages stages={state.data} today={today} onLeave={onLeave} />;
}

/** The same title, and the way to make one, in place of the lists and the table. */
function NoStages() {
  const keep = useKeepPeriod();
  return (
    <Card className={cardClass}>
      <Empty>
        <EmptyHeader>
          <EmptyTitle>Aún no tienes etapas</EmptyTitle>
          <EmptyDescription>Ponle nombre y fechas a un periodo, como un déficit, para compararlo con otro.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild variant="outline">
            <Link to={keep('/ajustes')}>Ir a Ajustes</Link>
          </Button>
        </EmptyContent>
      </Empty>
    </Card>
  );
}

function Stages({ stages, today, onLeave }: { stages: Stage[]; today: string; onLeave: () => void }) {
  const [params, setParams] = useSearchParams();
  const choice = readStages(params, stages, today);
  // A stage that no longer exists, or a default written, is corrected in the address.
  const corrected = writeStages(params, choice, stages, today).toString();
  const wrong = corrected !== params.toString();
  useEffect(() => {
    if (wrong) setParams(corrected, IN_PLACE);
  }, [wrong, corrected, setParams]);

  const against = choice.before === FIRST_WEEK ? 'first_week' : choice.before;
  const { state, retry } = usePeriodData(() => getReport({ stage: choice.now, against }), `${choice.now}:${against}`);
  const change = (next: StageChoice) => setParams(writeStages(params, next, stages, today), IN_PLACE);

  return (
    <>
      <StagePicker stages={stages} choice={choice} onChange={change} sides={state.kind === 'ready' ? state.data : null} today={today} />
      {state.kind === 'loading' && <Loading />}
      {state.kind === 'error' && <Failed retry={retry} />}
      {state.kind === 'ready' && state.data.kind === 'average' && <AveragesLine today={today} onLeave={onLeave} />}
      {state.kind === 'ready' && (
        <ReportCard report={state.data} note={state.data.kind === 'first_last' ? FIRST_LAST_NOTE : 'El cambio de la grasa corporal va en puntos porcentuales.'} />
      )}
    </>
  );
}

/** What two stages compare, and the way to the start against today: "Periodos" in "Todo". */
function AveragesLine({ today, onLeave }: { today: string; onLeave: () => void }) {
  const [params] = useSearchParams();
  const periods = new URLSearchParams(params);
  ['vista', 'ahora', 'antes'].forEach((name) => periods.delete(name));
  const search = `?${writePeriod(periods, { ...readPeriod(periods, today), option: 'todo' })}`;
  return (
    <p className="px-2 text-[13px] leading-normal text-muted-foreground">
      Compara el promedio de cada etapa. Para ver tu inicio contra hoy, usa{' '}
      {/* A link inside a sentence: the invisible strip over and under it makes it 44 px to the finger. */}
      <Button asChild variant="link" className="relative h-auto p-0 text-[13px] font-normal after:absolute after:inset-x-0 after:-inset-y-3.5">
        <Link to={{ search }} replace preventScrollReset onClick={onLeave}>
          Periodos → Todo
        </Link>
      </Button>
      .
    </p>
  );
}

const FIRST_LAST_NOTE = 'Cada cifra es de una sola semana. Si un dato usa otras, lo dice bajo su nombre. El cambio de la grasa corporal va en puntos porcentuales.';

function ReportCard({ report, note }: { report: Report; note: string }) {
  return (
    <Card className={cardClass}>
      <CardContent className="flex flex-col gap-3">
        <ReportTable report={report} caption="Antes, ahora y cambio de cada dato" />
        <p className="text-xs leading-normal text-muted-foreground">{note}</p>
      </CardContent>
    </Card>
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
      <ReportCard report={report} note={kind === 'first_last' ? FIRST_LAST_NOTE : 'Promedios de cada periodo. El cambio de la grasa corporal va en puntos porcentuales.'} />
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
          {Array.from({ length: 13 }, (_, i) => (
            <Skeleton key={i} className="h-6" />
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
