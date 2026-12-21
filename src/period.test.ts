import {
  apiQuery, defaultStages, keepPeriod, readPeriod, readStages, readView, reportLink, reportOrigin, writePeriod, writeStages, type Period,
} from './period';

/** A made-up today: yesterday, the last day a period can reach, is 2026-02-28. */
const TODAY = '2026-03-01';
const read = (search: string) => readPeriod(new URLSearchParams(search), TODAY);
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

describe('the dates of your choice in the address', () => {
  const dates = (from: string, to: string, compare = false): Period => ({ option: 'fechas', compare, from, to });

  it.each<[search: string, period: Period, query: string]>([
    ['periodo=fechas&desde=2026-01-07&hasta=2026-02-18', dates('2026-01-07', '2026-02-18'), '?period=custom&from=2026-01-07&to=2026-02-18'],
    [
      'periodo=fechas&desde=2026-02-28&hasta=2026-02-28&comparar=si',
      dates('2026-02-28', '2026-02-28', true),
      '?period=custom&from=2026-02-28&to=2026-02-28&compare=previous',
    ],
    // 1,830 days, both counted: the longest the API takes.
    ['periodo=fechas&desde=2021-02-25&hasta=2026-02-28', dates('2021-02-25', '2026-02-28'), '?period=custom&from=2021-02-25&to=2026-02-28'],
  ])('"%s" is read, written and asked to the API', (search, period, query) => {
    expect(read(search)).toEqual(period);
    expect(write('', period)).toBe(search);
    expect(apiQuery(period)).toBe(query);
  });

  it.each([
    'periodo=fechas',
    'periodo=fechas&desde=2026-01-07',
    'periodo=fechas&hasta=2026-01-07',
    'periodo=fechas&desde=2026-01-07&hasta=',
    'periodo=fechas&desde=2026-02-30&hasta=2026-02-27',
    'periodo=fechas&desde=2026-13-45&hasta=2026-02-27',
    'periodo=fechas&desde=7-1-2026&hasta=2026-02-18',
    'periodo=fechas&desde=2026-1-7&hasta=2026-02-18',
    'periodo=fechas&desde=2026-01-07T00:00&hasta=2026-02-18',
    'periodo=fechas&desde=2026-02-18&hasta=2026-01-07',
    'periodo=fechas&desde=2026-02-01&hasta=2026-03-01',
    'periodo=fechas&desde=2021-02-24&hasta=2026-02-28',
  ])('"%s" is the default, and the address is corrected', (search) => {
    expect(read(search)).toEqual(DEFAULT);
    expect(write(search, read(search))).toBe('');
  });

  it('choosing another option leaves the dates out', () => {
    expect(write('periodo=fechas&desde=2026-01-07&hasta=2026-02-18', { option: '30d', compare: false })).toBe('periodo=30d');
    expect(write('', { option: '30d', compare: false, from: '2026-01-07', to: '2026-02-18' })).toBe('periodo=30d');
  });

  it('wrong dates keep "Comparar"', () => {
    const search = 'periodo=fechas&desde=2026-02-18&comparar=si';
    expect(read(search)).toEqual({ option: '90d', compare: true });
    expect(write(search, read(search))).toBe('comparar=si');
  });

  it('a link keeps the dates', () => {
    expect(keepPeriod('?sesion=A&periodo=fechas&desde=2026-01-07&hasta=2026-02-18', { sesion: 'B' }, TODAY)).toBe(
      '?sesion=B&periodo=fechas&desde=2026-01-07&hasta=2026-02-18',
    );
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

describe('the stages of the report', () => {
  const stage = (id: string, startsOn: string, endsOn: string | null = null) => ({ id, startsOn, endsOn });
  const TODAY = '2026-12-20';

  it.each<[string, ReturnType<typeof stage>[], { now: string; before: string }]>([
    ['one stage: its own first week', [stage('a', '2026-11-02')], { now: 'a', before: 'inicio' }],
    ['two: the latest against the one before', [stage('b', '2026-11-02'), stage('a', '2026-05-11', '2026-10-25')], { now: 'b', before: 'a' }],
    ['three: the latest two', [stage('c', '2026-11-02'), stage('b', '2026-05-11', '2026-10-25'), stage('a', '2026-02-02', '2026-05-03')], { now: 'c', before: 'b' }],
    ['a future one is never the default', [stage('f', '2027-02-01'), stage('b', '2026-11-02', '2026-12-31'), stage('a', '2026-05-11', '2026-10-25')], { now: 'b', before: 'a' }],
    ['only future ones: the latest of them', [stage('g', '2027-06-01'), stage('f', '2027-02-01', '2027-05-01')], { now: 'g', before: 'inicio' }],
  ])('%s', (_, stages, expected) => {
    expect(defaultStages(stages, TODAY)).toEqual(expected);
  });

  const stages = [stage('c', '2026-11-02'), stage('b', '2026-05-11', '2026-10-25'), stage('a', '2026-02-02', '2026-05-03')];
  it.each<[string, { now: string; before: string }]>([
    ['vista=etapas', { now: 'c', before: 'b' }],
    ['vista=etapas&ahora=b&antes=a', { now: 'b', before: 'a' }],
    ['vista=etapas&ahora=b', { now: 'b', before: 'a' }],
    ['vista=etapas&ahora=a&antes=inicio', { now: 'a', before: 'inicio' }],
    ['vista=etapas&ahora=borrada&antes=a', { now: 'c', before: 'a' }],
    ['vista=etapas&ahora=b&antes=b', { now: 'b', before: 'a' }],
    ['vista=etapas&ahora=b&antes=borrada', { now: 'b', before: 'a' }],
  ])('"%s" is read as %j', (search, choice) => {
    expect(readStages(new URLSearchParams(search), stages, TODAY)).toEqual(choice);
  });

  it.each<[{ now: string; before: string }, string]>([
    [{ now: 'c', before: 'b' }, 'periodo=7d&vista=etapas'],
    [{ now: 'b', before: 'a' }, 'periodo=7d&vista=etapas&ahora=b'],
    [{ now: 'c', before: 'inicio' }, 'periodo=7d&vista=etapas&antes=inicio'],
    [{ now: 'a', before: 'inicio' }, 'periodo=7d&vista=etapas&ahora=a'],
  ])('%j is written without its defaults', (choice, search) => {
    expect(writeStages(new URLSearchParams('periodo=7d&vista=etapas&ahora=x&antes=y'), choice, stages, TODAY).toString()).toBe(search);
  });

  it('the view is read from the address', () => {
    expect(readView(new URLSearchParams('vista=etapas'))).toBe('etapas');
    expect(readView(new URLSearchParams('vista=otra'))).toBe('periodos');
    expect(readView(new URLSearchParams(''))).toBe('periodos');
  });
});
