import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { cn } from 'cn';
import { getHome, type Home } from '@/api/home';
import { HorizonBand } from '@/charts/HorizonBand';
import { WeeklyWeightChart } from '@/charts/WeeklyWeightChart';
import { IndicatorCard } from '@/components/IndicatorCard';
import { StaleSourceBanner } from '@/components/StaleSourceBanner';
import { Button } from '@/components/ui/button';
import { addDays, formatWeek, weekStart } from '@/dates';
import { oneDecimal, whole } from '@/numbers';

type State = { kind: 'loading' } | { kind: 'unavailable' } | { kind: 'ready'; home: Home };
type Indicators = Home['indicators'];

const NOTHING_TO_COMPARE = 'Sin datos para comparar';
const linkClass = 'flex min-h-11 items-center self-start text-sm text-link underline underline-offset-4';

/** null stays null, so a card can tell "no data" from 0. */
const write = (value: number | null, text: (value: number) => string) => (value === null ? null : text(value));

/** 408 is "6 h 48 min"; 420 is "7 h". */
function duration(minutes: number): string {
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)} h${rest ? ` ${rest} min` : ''}`;
}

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

/** Inicio: the weight, a sentence about the last weeks, the weight of 12 weeks and five indicators. */
export function InicioScreen() {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);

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
      <h1 className="sr-only">Inicio</h1>
      {state.kind === 'loading' && <Loading />}
      {state.kind === 'unavailable' && (
        <div className="flex flex-col items-start gap-3 px-2">
          <p role="alert">No se pudo cargar tu resumen</p>
          <Button onClick={retry}>Reintentar</Button>
        </div>
      )}
      {state.kind === 'ready' && <Summary home={state.home} />}
      {/* The only way to Ajustes until the navigation exists (M6a, Task 10). */}
      <Link to="/ajustes" className={cn(linkClass, 'px-2')}>
        Ajustes
      </Link>
    </>
  );
}

function Summary({ home }: { home: Home }) {
  const { weight, bodyFat, energy, sleep, steps, strength } = home.indicators;
  // asOf is the last complete day, yesterday. On the 1st, the month it counts is already over.
  const today = addDays(home.asOf, 1);
  const monthEnded = today.endsWith('-01');
  return (
    <>
      {home.staleSources.map((source) => (
        <StaleSourceBanner key={source.source} source={source} />
      ))}
      <div className="grid gap-4.5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-8">
        <div className="flex min-w-0 flex-col px-2 pt-3">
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
            <Link to="/ajustes" className={linkClass}>
              Pon tu límite de peso
            </Link>
          )}
          {home.weightLimitKg !== null && home.marginToLimitKg !== null && (
            <div className="-mx-6 mt-3.5 lg:mx-0">
              <HorizonBand marginKg={home.marginToLimitKg} limitKg={home.weightLimitKg} />
            </div>
          )}
          <p className="mt-3.5 leading-normal lg:text-[17px]">{home.summary}</p>
        </div>
        <section aria-labelledby="weight-12w" className="flex min-w-0 flex-col gap-2.5 rounded-box bg-card p-3.5 lg:p-5.5">
          <h2 id="weight-12w" className="text-[13px] text-muted-foreground lg:text-sm">
            Peso, últimas 12 semanas
          </h2>
          <WeeklyWeightChart series={home.weightSeries} usualRange={home.usualRange} limitKg={home.weightLimitKg} />
        </section>
      </div>
      <div className="grid auto-rows-fr grid-cols-2 gap-2 lg:mt-3 lg:grid-cols-5 lg:gap-4">
        <IndicatorCard
          label="Grasa"
          value={write(bodyFat.value, (v) => `${oneDecimal.format(v)} %`)}
          detail={bodyFatDetail(bodyFat)}
          dimmed={bodyFat.stale}
        />
        <IndicatorCard
          label="Gasto diario"
          value={write(energy.value, (v) => `${whole.format(v)} kcal`)}
          detail={energyDetail(energy)}
        />
        <IndicatorCard
          label="Sueño"
          value={write(sleep.value, duration)}
          detail={`Promedio de 14 días, meta ${duration(sleep.goal)}`}
          goalRatio={sleep.value === null ? null : sleep.value / sleep.goal}
        />
        <IndicatorCard
          label="Pasos"
          value={write(steps.value, (v) => whole.format(v))}
          detail={`Promedio de 30 días, meta ${whole.format(steps.goal)}`}
          goalRatio={steps.value === null ? null : steps.value / steps.goal}
        />
        <div className="col-span-2 lg:col-span-1">
          <IndicatorCard
            label={monthEnded ? 'Fuerza el mes pasado' : 'Fuerza este mes'}
            value={write(strength.value, (v) => `${whole.format(v)} ${v === 1 ? 'sesión' : 'sesiones'}`)}
            detail={
              strength.comparison.previous === null
                ? NOTHING_TO_COMPARE
                : `${whole.format(strength.comparison.previous)} el mes ${monthEnded ? 'anterior' : 'pasado'}`
            }
          />
        </div>
      </div>
    </>
  );
}

/** The same blocks and heights as the summary, so nothing jumps when it arrives. */
function Loading() {
  return (
    <div role="status" className="flex flex-col gap-4">
      <span className="sr-only">Cargando tu resumen…</span>
      <div aria-hidden="true" className="flex flex-col gap-3 px-2 pt-3">
        <div className="h-18 w-48 rounded-field bg-muted lg:h-22" />
        <div className="h-5 w-full max-w-sm rounded-field bg-muted" />
        <div className="h-30 lg:max-w-sm" />
        <div className="h-12 w-full max-w-md rounded-field bg-muted" />
      </div>
      <div aria-hidden="true" className="h-[202px] rounded-box bg-card lg:hidden" />
      <div aria-hidden="true" className="grid grid-cols-2 gap-2 lg:mt-3 lg:grid-cols-5 lg:gap-4">
        {['Grasa', 'Gasto', 'Sueño', 'Pasos', 'Fuerza'].map((name) => (
          <div key={name} className="h-32 rounded-box bg-card last:col-span-2 lg:last:col-span-1" />
        ))}
      </div>
    </div>
  );
}
