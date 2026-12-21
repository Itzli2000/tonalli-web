/** How each option of the selector is asked to the API. */
const API_PERIODS = { '7d': '7d', '30d': '30d', '90d': '90d', anio: 'ytd', todo: 'all' } as const;

export type PeriodOption = keyof typeof API_PERIODS;

export interface Period {
  option: PeriodOption;
  /** Whether "Comparar" is on. */
  compare: boolean;
}

/** An address without a period means this one, and it is never written. */
const DEFAULT_OPTION: PeriodOption = '90d';

/** What a screen shows when the address says nothing. */
export const DEFAULT_PERIOD: Period = { option: DEFAULT_OPTION, compare: false };

const isOption = (value: string | null): value is PeriodOption => value !== null && Object.hasOwn(API_PERIODS, value);

/** What the address does not say, or says wrong, is the default. */
export function readPeriod(params: URLSearchParams): Period {
  const option = params.get('periodo');
  return { option: isOption(option) ? option : DEFAULT_OPTION, compare: params.get('comparar') === 'si' };
}

/** The same address with that period. The rest stays, in its order. */
export function writePeriod(params: URLSearchParams, { option, compare }: Period): URLSearchParams {
  const next = new URLSearchParams(params);
  if (option === DEFAULT_OPTION) next.delete('periodo');
  else next.set('periodo', option);
  if (compare) next.set('comparar', 'si');
  else next.delete('comparar');
  // They only mean something with dates of your choice, which do not exist yet.
  next.delete('desde');
  next.delete('hasta');
  return next;
}

const asSearch = (params: URLSearchParams) => (params.size > 0 ? `?${params}` : '');

/** The query of a link to another screen: what that screen needs and the period of this one. */
export function keepPeriod(search: string, extra?: Record<string, string>): string {
  return asSearch(writePeriod(new URLSearchParams(extra), readPeriod(new URLSearchParams(search))));
}

/** The query for the API, without its defaults. */
export function apiQuery({ option, compare }: Period): string {
  const query = new URLSearchParams();
  if (option !== DEFAULT_OPTION) query.set('period', API_PERIODS[option]);
  if (compare) query.set('compare', 'previous');
  return asSearch(query);
}
