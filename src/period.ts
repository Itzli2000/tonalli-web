import { addDays, inMexicoCity } from './dates';

/** How each option of the selector is asked to the API. `fechas` are the dates of your choice. */
const API_PERIODS = { '7d': '7d', '30d': '30d', '90d': '90d', anio: 'ytd', todo: 'all', fechas: 'custom' } as const;

export type PeriodOption = keyof typeof API_PERIODS;

export interface Period {
  option: PeriodOption;
  /** Whether "Comparar" is on. */
  compare: boolean;
  /** Only with `fechas`: the first and the last day, both included. */
  from?: string;
  to?: string;
}

/** The longest period of dates of your choice, both days counted, as the API takes it. */
export const MAX_DAYS = 1830;

/** Up to this many days, dates of your choice go by days in the API, and not by complete weeks. */
export const MAX_DAYS_BY_DAY = 31;

/** YYYY-MM-DD of a day that exists: February 30 would move to March. */
const isDay = (value: string | null): value is string => value !== null && !Number.isNaN(Date.parse(value)) && addDays(value, 0) === value;

/** Why two dates cannot be a period, or null when they can. `today` is the day in Mexico City. */
export function datesProblem(from: string, to: string, today: string): 'missing' | 'order' | 'future' | 'long' | null {
  if (!isDay(from) || !isDay(to)) return 'missing';
  if (from > to) return 'order';
  if (to >= today) return 'future';
  if (addDays(from, MAX_DAYS - 1) < to) return 'long';
  return null;
}

/** Today in Mexico City, whatever the time zone of the browser. */
export const todayInMexicoCity = () => inMexicoCity(new Date()).day;

/** An address without a period means this one, and it is never written. */
const DEFAULT_OPTION: PeriodOption = '90d';

/** What a screen shows when the address says nothing. */
export const DEFAULT_PERIOD: Period = { option: DEFAULT_OPTION, compare: false };

const isOption = (value: string | null): value is PeriodOption => value !== null && Object.hasOwn(API_PERIODS, value);

/** What the address does not say, or says wrong, is the default: also dates that are missing, impossible or out of order. */
export function readPeriod(params: URLSearchParams, today: string): Period {
  const option = params.get('periodo');
  const compare = params.get('comparar') === 'si';
  if (option === 'fechas') {
    const [from, to] = [params.get('desde'), params.get('hasta')];
    if (isDay(from) && isDay(to) && datesProblem(from, to, today) === null) return { option, compare, from, to };
    return { option: DEFAULT_OPTION, compare };
  }
  return { option: isOption(option) ? option : DEFAULT_OPTION, compare };
}

/** The same address with that period. The rest stays, in its order. */
export function writePeriod(params: URLSearchParams, { option, compare, from, to }: Period): URLSearchParams {
  const next = new URLSearchParams(params);
  if (option === DEFAULT_OPTION) next.delete('periodo');
  else next.set('periodo', option);
  // They only mean something with dates of your choice.
  if (option === 'fechas' && from && to) {
    next.set('desde', from);
    next.set('hasta', to);
  } else {
    next.delete('desde');
    next.delete('hasta');
  }
  if (compare) next.set('comparar', 'si');
  else next.delete('comparar');
  return next;
}

const asSearch = (params: URLSearchParams) => (params.size > 0 ? `?${params}` : '');

/** The query of a link to another screen: what that screen needs and the period of this one. */
export function keepPeriod(search: string, extra?: Record<string, string>, today = todayInMexicoCity()): string {
  return asSearch(writePeriod(new URLSearchParams(extra), readPeriod(new URLSearchParams(search), today)));
}

/** The query for the API, without its defaults. */
export function apiQuery({ option, compare, from, to }: Period): string {
  const query = new URLSearchParams();
  if (option !== DEFAULT_OPTION) query.set('period', API_PERIODS[option]);
  if (option === 'fechas' && from && to) {
    query.set('from', from);
    query.set('to', to);
  }
  if (compare) query.set('compare', 'previous');
  return asSearch(query);
}

/** The screens that open the report, and the name of each one in the link back. */
const REPORT_ORIGINS = { cuerpo: 'Cuerpo', actividad: 'Actividad', entrenos: 'Entrenos' } as const;
export type ReportOrigin = keyof typeof REPORT_ORIGINS;

const isOrigin = (value: string | null): value is ReportOrigin => value !== null && Object.hasOwn(REPORT_ORIGINS, value);

/** The link to the report from a screen, with its period. Cuerpo is the default, so it is never written. */
export function reportLink(search: string, from: ReportOrigin): { pathname: string; search: string } {
  return { pathname: '/informe', search: keepPeriod(search, from === 'cuerpo' ? undefined : { de: from }) };
}

/** Where the report goes back to: the screen of `de`, or Cuerpo without it or with an unknown one. */
export function reportOrigin(search: string): { from: ReportOrigin; name: string; to: { pathname: string; search: string } } {
  const de = new URLSearchParams(search).get('de');
  const from = isOrigin(de) ? de : 'cuerpo';
  return { from, name: REPORT_ORIGINS[from], to: { pathname: `/${from}`, search: keepPeriod(search) } };
}

/** What the report compares: two periods, or two stages. */
export type ReportView = 'periodos' | 'etapas';

export const readView = (params: URLSearchParams): ReportView => (params.get('vista') === 'etapas' ? 'etapas' : 'periodos');

/** "Antes" can be a stage or `inicio`: the first week of the stage of "Ahora". */
export const FIRST_WEEK = 'inicio';
export interface StageChoice {
  now: string;
  before: string;
}
type DatedStage = { id: string; startsOn: string };

/** Oldest first, by their first day. */
const byStart = <T extends DatedStage>(stages: T[]) => [...stages].sort((a, b) => a.startsOn.localeCompare(b.startsOn));

/** The stage that started just before this one, or its own first week. */
function stageBefore(stages: DatedStage[], now: string, today: string): string {
  const start = stages.find(({ id }) => id === now)!.startsOn;
  const earlier = byStart(stages).filter(({ startsOn }) => startsOn < start && startsOn <= today);
  return earlier.at(-1)?.id ?? FIRST_WEEK;
}

/**
 * "Ahora" is the latest stage that has started, and "Antes" the one before it (design 7.2). A future
 * stage is never the default, unless there are only future ones: then the latest of them.
 */
export function defaultStages(stages: DatedStage[], today: string): StageChoice {
  const sorted = byStart(stages);
  const now = (sorted.findLast(({ startsOn }) => startsOn <= today) ?? sorted.at(-1)!).id;
  return { now, before: stageBefore(stages, now, today) };
}

/** The stages of the address. One that does not exist, or "Antes" equal to "Ahora", is read as its default. */
export function readStages(params: URLSearchParams, stages: DatedStage[], today: string): StageChoice {
  const exists = (id: string | null) => id !== null && stages.some((stage) => stage.id === id);
  const asked = params.get('ahora');
  const now = exists(asked) ? asked! : defaultStages(stages, today).now;
  const before = params.get('antes');
  const valid = before === FIRST_WEEK || (exists(before) && before !== now);
  return { now, before: valid ? before! : stageBefore(stages, now, today) };
}

/** The same address with these stages; a default is never written. */
export function writeStages(params: URLSearchParams, { now, before }: StageChoice, stages: DatedStage[], today: string): URLSearchParams {
  const next = new URLSearchParams(params);
  next.set('vista', 'etapas');
  if (now === defaultStages(stages, today).now) next.delete('ahora');
  else next.set('ahora', now);
  if (before === stageBefore(stages, now, today)) next.delete('antes');
  else next.set('antes', before);
  return next;
}
