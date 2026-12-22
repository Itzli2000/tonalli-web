import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { cn } from 'cn';
import { getHome, type Home } from '@/api/home';
import { useFirstTime } from '@/charts/first-time';
import { Horizon } from '@/charts/Horizon';
import { IndicatorGroup, IndicatorItem, IndicatorSkeleton } from '@/components/IndicatorItem';
import { StaleSourceAlert } from '@/components/StaleSourceAlert';
import { WeightAlertBanner } from '@/components/WeightAlertBanner';
import { Button } from '@/components/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { addDays, formatWeek, weekStart } from '@/dates';
import { useKeepPeriod } from '@/hooks/use-period';
import { duration, oneDecimal, whole } from '@/numbers';

type State = { kind: 'loading' } | { kind: 'unavailable' } | { kind: 'ready'; home: Home };
type Indicators = Home['indicators'];

const NOTHING_TO_COMPARE = 'Sin datos para comparar';
const linkClass = 'flex min-h-11 items-center self-start text-sm text-link underline underline-offset-4';

/** null stays null, so an indicator can tell "no data" from 0. */
const write = (value: number | null, text: (value: number) => string) => (value === null ? null : text(value));

/** "0.4 kg menos", "120 más" or null when nothing changed: words, not signs or colors. */
function change(delta: number, format: Intl.NumberFormat, unit = ''): string | null {
  return delta === 0 ? null : `${format.format(Math.abs(delta))}${unit} ${delta < 0 ? 'menos' : 'más'}`;
}

/** What the big figure is: which week it averages and how it compares. */
function weightCaption({ asOf, comparison }: Indicators['weight'], today: string): string {
  if (asOf === null) return 'Aún no hay pesajes';
  const monday = weekStart(asOf);
  const thisMonday = weekStart(today);
  const current = monday === thisMonday;
  if (!current && monday !== addDays(thisMonday, -7)) return `Última semana con pesajes: ${formatWeek(monday)}`;
  const week = `Peso promedio de ${current ? 'esta semana' : 'la semana pasada'}`;
  if (comparison.delta === null) return `${week}. ${NOTHING_TO_COMPARE}`;
  const than = `que ${current ? 'hace 4 semanas' : '4 semanas antes'}`;
  return `${week}, ${change(comparison.delta, oneDecimal, ' kg') ?? 'igual'} ${than}`;
}

function bodyFatDetail({ asOf, stale, comparison: { delta } }: Indicators['bodyFat']): string {
  if (stale && asOf) return `Semana del ${formatWeek(weekStart(asOf))}`;
  if (delta === null) return NOTHING_TO_COMPARE;
  return `${change(delta, oneDecimal) ?? 'Sin cambio'} en 4 semanas`;
}

function energyDetail({ comparison: { delta } }: Indicators['energy']): string {
  return delta === null ? NOTHING_TO_COMPARE : `${change(delta, whole) ?? 'Igual'} que los 30 días previos`;
}

/** Whether the user has not sent anything yet. */
function isEmpty({ indicators, weightSeries }: Home): boolean {
  return Object.values(indicators).every(({ value }) => value === null) && weightSeries.points.every(({ value }) => value === null);
}

/** Inicio: the weight, its last 12 weeks, a sentence about them and five indicators. */
export function InicioScreen() {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let active = true;
    getHome()
      .then((home) => active && setState({ kind: 'ready', home }))
      .catch(() => active && setState({ kind: 'unavailable' }));
    return () => {
      active = false;
    };
  }, [attempt]);

  function retry() {
    setState({ kind: 'loading' });
    setAttempt((n) => n + 1);
  }

  return (
    <>
      {/* It takes the focus when the alert closes, but not with the keyboard. */}
      <h1 ref={title} tabIndex={-1} className="sr-only">
        Inicio
      </h1>
      {state.kind === 'loading' && <Loading />}
      {state.kind === 'unavailable' && (
        <Empty role="alert">
          <EmptyHeader>
            <EmptyTitle>No se pudo cargar tu resumen</EmptyTitle>
          </EmptyHeader>
          <EmptyContent>
            <Button onClick={retry}>Reintentar</Button>
          </EmptyContent>
        </Empty>
      )}
      {state.kind === 'ready' && (
        <div className="flex flex-col gap-5 px-2 lg:gap-6">
          {state.home.weightAlert && <WeightAlertBanner alert={state.home.weightAlert} onClose={() => title.current?.focus({ preventScroll: true })} />}
          {state.home.staleSources.map((source) => (
            <StaleSourceAlert key={source.source} source={source} />
          ))}
          {isEmpty(state.home) ? <NoData /> : <Summary home={state.home} />}
        </div>
      )}
    </>
  );
}

function NoData() {
  const keep = useKeepPeriod();
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>Aún no hay datos</EmptyTitle>
        <EmptyDescription>Tu resumen aparece aquí cuando llega el primer día completo.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button asChild variant="outline">
          <Link to={keep('/ajustes')}>Ir a Ajustes</Link>
        </Button>
      </EmptyContent>
    </Empty>
  );
}

/** On desktop the sentence goes next to the figure, and the horizon under both. */
function Overview({ figure, horizon, sentence }: { figure: ReactNode; horizon: ReactNode; sentence: ReactNode }) {
  return (
    <div className="grid gap-x-8 pt-1 lg:pt-0 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div className="flex min-w-0 flex-col">{figure}</div>
      <div className="mt-5.5 min-w-0 lg:mt-6 lg:col-span-2 lg:row-start-2">{horizon}</div>
      <div className="mt-2.5 max-w-122 lg:col-start-2 lg:row-start-1 lg:mt-0 lg:self-end">{sentence}</div>
    </div>
  );
}

function Summary({ home }: { home: Home }) {
  const keep = useKeepPeriod();
  const { weight, bodyFat, energy, sleep, steps, strength } = home.indicators;
  // One sequence for the whole screen, the first time its data arrives.
  const animate = useFirstTime('inicio');
  // asOf is the last complete day, yesterday. On the 1st, the month it counts is already over.
  const today = addDays(home.asOf, 1);
  const monthEnded = today.endsWith('-01');
  return (
    <>
      <Overview
        figure={
          <>
            <p
              data-testid="headline"
              className={cn(
                'font-display text-7xl leading-none font-light tracking-[-0.01em] tabular-nums lg:text-[88px]',
                (weight.stale || weight.value === null) && 'text-muted-foreground',
              )}
            >
              {weight.value === null ? (
                'Sin datos'
              ) : (
                <>
                  {oneDecimal.format(weight.value)}
                  <span className="text-2xl text-muted-foreground lg:text-[28px]"> kg</span>
                </>
              )}
            </p>
            <p className="mt-2 text-sm leading-[1.45] text-muted-foreground lg:text-[15px]">{weightCaption(weight, today)}</p>
            {home.weightLimitKg === null && (
              <Link to={keep('/ajustes')} className={linkClass}>
                Pon tu límite de peso
              </Link>
            )}
          </>
        }
        horizon={<Horizon series={home.weightSeries} marginKg={home.marginToLimitKg} limitKg={home.weightLimitKg} animate={animate} />}
        sentence={<p className="leading-normal text-pretty lg:text-[17px]">{home.summary}</p>}
      />
      <IndicatorGroup aria-label="Indicadores">
        <IndicatorItem
          label="Sueño"
          value={write(sleep.value, duration)}
          detail={`Promedio de 14 días, meta ${duration(sleep.goal)}`}
          goalRatio={sleep.value === null ? null : sleep.value / sleep.goal}
          animate={animate}
        />
        <IndicatorItem
          label="Pasos"
          value={write(steps.value, (v) => whole.format(v))}
          detail={`Promedio de 30 días, meta ${whole.format(steps.goal)}`}
          goalRatio={steps.value === null ? null : steps.value / steps.goal}
          animate={animate}
        />
        <IndicatorItem
          label="Grasa"
          value={write(bodyFat.value, (v) => oneDecimal.format(v))}
          unit="%"
          detail={bodyFatDetail(bodyFat)}
          dimmed={bodyFat.stale}
        />
        <IndicatorItem
          label="Gasto diario"
          value={write(energy.value, (v) => whole.format(v))}
          unit="kcal"
          detail={energyDetail(energy)}
        />
        <IndicatorItem
          label={monthEnded ? 'Fuerza el mes pasado' : 'Fuerza este mes'}
          value={write(strength.value, (v) => whole.format(v))}
          unit={strength.value === 1 ? 'sesión' : 'sesiones'}
          detail={
            strength.comparison.previous === null
              ? NOTHING_TO_COMPARE
              : `${whole.format(strength.comparison.previous)} el mes ${monthEnded ? 'anterior' : 'pasado'}`
          }
        />
      </IndicatorGroup>
    </>
  );
}

/** The same blocks and heights as the summary, so nothing jumps when it arrives. */
function Loading() {
  return (
    <div role="status" className="px-2">
      <span className="sr-only">Cargando tu resumen…</span>
      <div aria-hidden="true" className="flex flex-col gap-5 lg:gap-6">
        <Overview
          figure={
            <>
              <Skeleton className="h-18 w-44 lg:h-22 lg:w-52" />
              <Skeleton className="mt-2 h-10 w-full lg:h-11" />
            </>
          }
          horizon={<Skeleton className="h-49 lg:h-60.5" />}
          sentence={<Skeleton className="h-24 w-full lg:h-19" />}
        />
        <IndicatorGroup>
          {['Sueño', 'Pasos', 'Grasa', 'Gasto', 'Fuerza'].map((name, index) => (
            <IndicatorSkeleton key={name} meter={index < 2} />
          ))}
        </IndicatorGroup>
      </div>
    </div>
  );
}
