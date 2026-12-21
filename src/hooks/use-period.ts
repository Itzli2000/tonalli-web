import { useEffect } from 'react';
import { useLocation, useSearchParams, type To } from 'react-router';
import { keepPeriod, readPeriod, todayInMexicoCity, writePeriod, type Period } from '@/period';

/** "Back" leaves the screen instead of undoing choices, and the page does not jump. */
const IN_PLACE = { replace: true, preventScrollReset: true };

/** The period of the address and how to change it. A period that is wrong there is corrected. */
export function usePeriod(): [Period, (next: Period) => void] {
  const [params, setParams] = useSearchParams();
  const period = readPeriod(params, todayInMexicoCity());
  const corrected = writePeriod(params, period).toString();
  const wrong = corrected !== params.toString();

  useEffect(() => {
    if (wrong) setParams(corrected, IN_PLACE);
  }, [wrong, corrected, setParams]);

  return [period, (next) => setParams(writePeriod(params, next), IN_PLACE)];
}

/** Builds every link inside the app, so none of them loses the period. */
export function useKeepPeriod(): (pathname: string, extra?: Record<string, string>) => To {
  const { search } = useLocation();
  return (pathname, extra) => ({ pathname, search: keepPeriod(search, extra) });
}
