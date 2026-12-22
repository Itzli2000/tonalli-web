import { useState } from 'react';
import { XIcon } from 'lucide-react';
import type { Home } from '@/api/home';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { upToTwo } from '@/numbers';
import { closeAlert, isAlertClosed } from '@/weight-alert-closed';

interface Props {
  alert: NonNullable<Home['weightAlert']>;
  now?: Date;
  /** The button goes away with the banner: the screen moves the focus. */
  onClose?: () => void;
}

/** Says that the weekly weight has been above the limit for some weeks. Closed, it is gone until Monday. */
export function WeightAlertBanner({ alert, now = new Date(), onClose }: Props) {
  const [closed, setClosed] = useState(() => isAlertClosed(now));
  if (closed) return null;

  function close() {
    closeAlert(now);
    setClosed(true);
    onClose?.();
  }

  return (
    // Like the mark of a source, it is there from the start and does not interrupt a screen reader.
    <Alert role="status" className="border-limit/50 py-3 pr-1.5 lg:max-w-2xl [&>svg]:text-limit">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <path d="M12 8v5M12 16h.01" />
        <circle cx="12" cy="12" r="9" />
      </svg>
      <div className="col-start-2 grid grid-cols-[1fr_auto] items-start gap-x-1">
        <div className="flex flex-col gap-1 pt-0.5">
          <AlertTitle className="line-clamp-none leading-normal">
            Tu promedio semanal lleva {alert.weeksAbove} semanas arriba de tu límite de {upToTwo.format(alert.limitKg)} kg.
          </AlertTitle>
          <AlertDescription>Revisa tu plan con tu médico.</AlertDescription>
        </div>
        <Button variant="ghost" size="icon" aria-label="Cerrar aviso" className="-mt-2 size-11 text-muted-foreground" onClick={close}>
          <XIcon />
        </Button>
      </div>
    </Alert>
  );
}
