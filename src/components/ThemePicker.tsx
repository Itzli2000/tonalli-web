import { useId, useRef, useState, useSyncExternalStore } from 'react';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { chooseTheme, currentTheme, subscribeTheme, type Theme } from '@/theme/theme';

const OPTIONS: { value: Theme; text: string }[] = [
  { value: 'light', text: 'Claro' },
  { value: 'dark', text: 'Oscuro' },
  { value: 'system', text: 'Sistema' },
];

const isTheme = (value: string): value is Theme => OPTIONS.some((option) => option.value === value);

/** The theme of the app. It is applied at once, and it says so when it could not be saved. */
export function ThemePicker() {
  const labelId = useId();
  const theme = useSyncExternalStore(subscribeTheme, currentTheme);
  const [notSaved, setNotSaved] = useState(false);
  const lastChoice = useRef(0);

  async function choose(next: Theme) {
    const choice = ++lastChoice.current;
    const result = await chooseTheme(next);
    // Each choice has its own result: only the one of the last choice counts.
    if (choice === lastChoice.current) setNotSaved(result === 'device');
  }

  return (
    <div className="flex flex-col gap-2">
      <div>
        <p id={labelId} className="text-[13px] leading-normal text-muted-foreground">
          Tema
        </p>
        {/* Over the options: the menu grows upwards, so while it has room they do not move. Always here, to be announced. */}
        <div role="status">
          {notSaved && (
            <p className="mt-2 rounded-field bg-muted px-3 py-2 text-sm">
              No se pudo guardar. Se aplicó solo en este dispositivo.
            </p>
          )}
        </div>
      </div>
      <ToggleGroup
        type="single"
        variant="outline"
        aria-labelledby={labelId}
        value={theme}
        // Tapping the chosen option again would leave none, and one is always chosen.
        onValueChange={(value) => isTheme(value) && void choose(value)}
        className="w-full"
      >
        {OPTIONS.map(({ value, text }) => (
          <ToggleGroupItem key={value} value={value} className="h-11 flex-1 px-0 font-normal data-[state=on]:font-semibold">
            {text}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}
