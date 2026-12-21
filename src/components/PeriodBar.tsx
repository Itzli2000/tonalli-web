import { useId } from 'react';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import type { Period, PeriodOption } from '@/period';

interface Option {
  value: PeriodOption;
  text: string;
  /** What a screen reader says, when "d" would not be clear. */
  name?: string;
  /** The text of the switch. */
  compares: string;
}

const FIRST_AND_LAST = 'Comparar la primera semana con la última';
const OPTIONS: Option[] = [
  { value: '7d', text: '7 d', name: '7 días', compares: 'Comparar con los 7 días anteriores' },
  { value: '30d', text: '30 d', name: '30 días', compares: 'Comparar con los 30 días anteriores' },
  { value: '90d', text: '90 d', name: '90 días', compares: 'Comparar con los 90 días anteriores' },
  { value: 'anio', text: 'Año', compares: FIRST_AND_LAST },
  { value: 'todo', text: 'Todo', compares: FIRST_AND_LAST },
];

const isOption = (value: string): value is PeriodOption => OPTIONS.some((option) => option.value === value);

interface PeriodBarProps {
  period: Period;
  onChange: (next: Period) => void;
  /** Without it there is no "Comparar": Ejercicio and Informe. */
  comparable?: boolean;
}

/** The period of a screen and "Comparar": the switch goes under the options on a phone and next to them from lg. */
export function PeriodBar({ period, onChange, comparable = true }: PeriodBarProps) {
  const switchId = useId();
  const { compares } = OPTIONS.find(({ value }) => value === period.option)!;
  return (
    <div className="flex flex-col items-start gap-x-6 px-2 lg:flex-row lg:items-center">
      <ToggleGroup
        type="single"
        variant="outline"
        aria-label="Periodo"
        value={period.option}
        // Tapping the chosen option again would leave none, and one is always chosen.
        onValueChange={(value) => isOption(value) && onChange({ ...period, option: value })}
        className="w-full min-[375px]:w-fit"
      >
        {OPTIONS.map(({ value, text, name }) => (
          <ToggleGroupItem key={value} value={value} aria-label={name} className="h-11 flex-1 px-3 text-[15px] font-normal min-[375px]:flex-none">
            {text}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {comparable && (
        // 44 px to tap, but on a phone it reaches into the gap below, so it looks as close to the cards as in the images.
        <div className="flex min-h-11 items-center gap-3 max-lg:-mb-2.5">
          <Switch id={switchId} checked={period.compare} onCheckedChange={(compare) => onChange({ ...period, compare })} />
          <Label htmlFor={switchId} className="min-h-11 leading-snug font-normal">
            {compares}
          </Label>
        </div>
      )}
    </div>
  );
}
