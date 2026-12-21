import { apiQuery, keepPeriod, readPeriod, reportLink, reportOrigin, writePeriod, type Period } from './period';

const read = (search: string) => readPeriod(new URLSearchParams(search));
const write = (search: string, period: Period) => writePeriod(new URLSearchParams(search), period).toString();
const DEFAULT: Period = { option: '90d', compare: false };

describe('the period in the address', () => {
  it.each<[search: string, period: Period, query: string]>([
    ['', DEFAULT, ''],
    ['periodo=7d', { option: '7d', compare: false }, '?period=7d'],
    ['periodo=30d', { option: '30d', compare: false }, '?period=30d'],
    ['periodo=anio', { option: 'anio', compare: false }, '?period=ytd'],
    ['periodo=todo', { option: 'todo', compare: false }, '?period=all'],
    ['comparar=si', { option: '90d', compare: true }, '?compare=previous'],
    ['periodo=anio&comparar=si', { option: 'anio', compare: true }, '?period=ytd&compare=previous'],
  ])('"%s" is read, written and asked to the API', (search, period, query) => {
    expect(read(search)).toEqual(period);
    expect(write('', period)).toBe(search);
    expect(apiQuery(period)).toBe(query);
  });

  it.each([
    'periodo=90d',
    'periodo=',
    'periodo=30D',
    'periodo=ytd',
    'periodo=toString',
    'comparar=no',
    'comparar=',
    'desde=2026-01-05&hasta=2026-02-01',
    'periodo=90d&desde=2026-01-05',
  ])('"%s" is the default, which is not written', (search) => {
    expect(read(search)).toEqual(DEFAULT);
    expect(write(search, read(search))).toBe('');
  });

  it('what is right stays when the rest is wrong', () => {
    const search = 'periodo=30d&comparar=no&desde=2026-01-05';
    expect(write(search, read(search))).toBe('periodo=30d');
  });

  it('a repeated value counts once, the first time', () => {
    expect(write('periodo=30d&periodo=7d', read('periodo=30d&periodo=7d'))).toBe('periodo=30d');
  });

  it('writing keeps the rest and its order, and does not touch what it receives', () => {
    const params = new URLSearchParams('periodo=30d&sesion=A%26b');
    expect(writePeriod(params, { option: '7d', compare: true }).toString()).toBe('periodo=7d&sesion=A%26b&comparar=si');
    expect(params.toString()).toBe('periodo=30d&sesion=A%26b');
  });
});

describe('the period in a link', () => {
  it('keeps the period and nothing else', () => {
    expect(keepPeriod('?sesion=A&periodo=30d&comparar=si')).toBe('?periodo=30d&comparar=si');
  });

  it('adds what the link needs', () => {
    expect(keepPeriod('?periodo=30d', { sesion: 'A&b' })).toBe('?sesion=A%26b&periodo=30d');
  });

  it.each(['', '?sesion=A', '?periodo=nunca', '?periodo=90d'])('from "%s" there is nothing to keep', (search) => {
    expect(keepPeriod(search)).toBe('');
  });
});

describe('the report link', () => {
  it.each<[from: 'cuerpo' | 'actividad' | 'entrenos', search: string, expected: string]>([
    ['cuerpo', '?periodo=anio&comparar=si', '?periodo=anio&comparar=si'],
    ['actividad', '?periodo=7d', '?de=actividad&periodo=7d'],
    ['entrenos', '?sesion=A', '?de=entrenos'],
  ])('from %s keeps the period and says where it comes from', (from, search, expected) => {
    expect(reportLink(search, from)).toEqual({ pathname: '/informe', search: expected });
  });

  it.each([
    ['', '/cuerpo', 'Cuerpo'],
    ['?de=actividad&periodo=30d', '/actividad?periodo=30d', 'Actividad'],
    ['?de=entrenos&periodo=todo&comparar=si', '/entrenos?periodo=todo&comparar=si', 'Entrenos'],
    ['?de=ajustes', '/cuerpo', 'Cuerpo'],
  ])('"%s" goes back to %s', (search, to, name) => {
    const back = reportOrigin(search);
    expect(`${back.to.pathname}${back.to.search}`).toBe(to);
    expect(back.name).toBe(name);
  });
});
