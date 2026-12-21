import { CalendarDaysIcon } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { addDays } from '@/dates';
import { datesProblem, todayInMexicoCity, type Period } from '@/period';

interface Range {
  from: string;
  to: string;
}

/** The days of the fixed options, which end yesterday as the charts of Actividad. */
const LAST_DAYS = { '7d': 7, '30d': 30, '90d': 90 } as const;

/** What the dialog starts with: the dates of the period on the screen. In Todo only the screen knows its first day. */
function startingDates(period: Period, days: Range | null | undefined, yesterday: string): Range {
  const { option } = period;
  if (option === 'fechas' && period.from && period.to) return { from: period.from, to: period.to };
  if (option === 'anio') return { from: `${yesterday.slice(0, 4)}-01-01`, to: yesterday };
  if (option === 'todo' || option === 'fechas') return days ?? { from: '', to: yesterday };
  return { from: addDays(yesterday, 1 - LAST_DAYS[option]), to: yesterday };
}

const PROBLEMS = {
  missing: 'Elige las dos fechas.',
  order: 'Desde no puede ser después de Hasta.',
  future: 'Hasta llega como máximo a ayer.',
  long: 'Elige como máximo 1,830 días, unos cinco años.',
} as const;

interface DatesDialogProps {
  period: Period;
  /** The days the screen shows, for Todo. */
  days?: Range | null;
  onChoose: (next: Period) => void;
}

/** The calendar button next to the selector, and the dialog to choose two dates. */
export function DatesDialog({ period, days, onChoose }: DatesDialogProps) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          aria-label="Elegir fechas"
          aria-pressed={period.option === 'fechas'}
          className="size-11 shrink-0 aria-pressed:bg-accent aria-pressed:text-accent-foreground"
        >
          <CalendarDaysIcon />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
        {/* The dialog unmounts it when it closes, so each time it starts again from the period on the screen. */}
        <DatesForm
          start={startingDates(period, days, addDays(todayInMexicoCity(), -1))}
          onCancel={() => setOpen(false)}
          onSend={({ from, to }) => {
            setOpen(false);
            onChoose({ option: 'fechas', compare: period.compare, from, to });
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function DatesForm({ start, onCancel, onSend }: { start: Range; onCancel: () => void; onSend: (dates: Range) => void }) {
  const id = useId();
  const [dates, setDates] = useState(start);
  const today = todayInMexicoCity();
  const problem = datesProblem(dates.from, dates.to, today);
  const problemId = `${id}-problem`;

  function send(event: FormEvent) {
    event.preventDefault();
    if (problem === null) onSend(dates);
  }

  const field = (key: keyof Range, label: string) => (
    <div className="flex min-w-0 flex-col gap-2">
      <Label htmlFor={`${id}-${key}`}>{label}</Label>
      <Input
        id={`${id}-${key}`}
        type="date"
        max={addDays(today, -1)}
        value={dates[key]}
        onChange={(event) => setDates((now) => ({ ...now, [key]: event.target.value }))}
        aria-invalid={problem !== null || undefined}
        aria-describedby={problem ? problemId : undefined}
      />
    </div>
  );

  return (
    <form onSubmit={send} className="flex flex-col gap-4">
      <DialogHeader className="text-left">
        <DialogTitle className="font-display text-2xl font-normal">Elegir fechas</DialogTitle>
        {/* Always the same: the API counts the weeks, not the web. */}
        <DialogDescription>Se compara por semanas completas, de lunes a domingo, con las mismas semanas justo antes.</DialogDescription>
      </DialogHeader>
      <div className="flex flex-col gap-2">
        <div className="grid gap-3 min-[360px]:grid-cols-2">
          {field('from', 'Desde')}
          {field('to', 'Hasta')}
        </div>
        <p id={problemId} aria-live="polite" className="min-h-5 text-sm text-limit">
          {problem && PROBLEMS[problem]}
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <Button type="submit" disabled={problem !== null}>
          Ver estas fechas
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
