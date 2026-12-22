import { closeAlert, isAlertClosed } from './weight-alert-closed';

/** An instant given as the time of Mexico City, which is UTC-6 all year. */
const inMexico = (local: string) => new Date(`${local}-06:00`);
const broken = () => {
  throw new DOMException('denied', 'SecurityError');
};

describe('weight alert closed', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('is open until it is closed', () => {
    expect(isAlertClosed(inMexico('2026-01-18T23:00:00'))).toBe(false);
  });

  it('keeps the Monday of the week in Mexico City', () => {
    // Sunday night there, already Monday in UTC.
    closeAlert(inMexico('2026-01-18T23:00:00'));
    expect(localStorage.getItem('tonalli:weight-alert-closed')).toBe('2026-01-12');
  });

  it('stays closed until Sunday ends in Mexico City, and opens on Monday', () => {
    closeAlert(inMexico('2026-01-18T23:00:00'));
    expect(isAlertClosed(inMexico('2026-01-18T23:59:00'))).toBe(true);
    expect(isAlertClosed(inMexico('2026-01-19T00:01:00'))).toBe(false);
  });

  it('with a storage that fails, is open and closing does not throw', () => {
    const storage = { getItem: broken, setItem: broken } as unknown as Storage;
    const now = inMexico('2026-01-15T12:00:00');
    expect(() => closeAlert(now, storage)).not.toThrow();
    expect(isAlertClosed(now, storage)).toBe(false);
  });

  it('does the same when the browser does not even give its storage', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(broken);
    const now = inMexico('2026-01-15T12:00:00');
    expect(() => closeAlert(now)).not.toThrow();
    expect(isAlertClosed(now)).toBe(false);
  });
});
