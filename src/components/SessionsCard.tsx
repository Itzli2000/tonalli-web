import { useId, useState } from 'react';
import { activityName } from '@/activity-names';
import { getWorkouts, type WorkoutPage, type WorkoutRow } from '@/api/workouts';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Empty, EmptyDescription } from '@/components/ui/empty';
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemTitle } from '@/components/ui/item';
import { formatSessionDay, inMexicoCity } from '@/dates';
import { whole } from '@/numbers';

const SOURCES: Record<WorkoutRow['source'], string> = { hevy: 'Hevy', hevy_and_watch: 'Hevy y reloj', watch: 'Reloj' };

/** "Lunes 12, 47 min, 14 series", or the calories instead of the sets for the watch. */
function describe({ day, durationMin, sets, activeKcal, source }: WorkoutRow, today: string): string {
  const amount =
    source === 'watch'
      ? activeKcal !== null && `${whole.format(activeKcal)} kcal`
      : `${sets} ${sets === 1 ? 'serie' : 'series'}`;
  return [formatSessionDay(day, today), `${durationMin} min`, amount].filter(Boolean).join(', ');
}

/** React calls it when the row appears. */
const takeFocus = (row: HTMLElement | null) => row?.focus();

interface SessionsCardProps {
  sessions: WorkoutPage;
  /** Receives the page that follows the sessions. */
  onMore: (next: WorkoutPage) => void;
}

/** Every session, newest first, 20 at a time. */
export function SessionsCard({ sessions: { items, nextAfter }, onMore }: SessionsCardProps) {
  const titleId = useId();
  const [more, setMore] = useState<'idle' | 'loading' | 'failed'>('idle');
  const [firstNew, setFirstNew] = useState<string>();
  const today = inMexicoCity(new Date()).day;

  async function loadMore(after: string) {
    // The button is not disabled while it loads, so the keyboard does not lose its place.
    if (more === 'loading') return;
    setMore('loading');
    try {
      const next = await getWorkouts(after);
      onMore(next);
      setFirstNew(next.items[0]?.id);
      setMore('idle');
    } catch {
      setMore('failed');
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2 id={titleId}>Sesiones</h2>
        </CardTitle>
      </CardHeader>
      {items.length > 0 ? (
        <CardContent>
          <ItemGroup aria-labelledby={titleId}>
            {items.map((row) => (
              <Item
                key={row.id}
                role="listitem"
                size="sm"
                // After "Ver más" the first new row has the focus.
                tabIndex={-1}
                ref={row.id === firstNew ? takeFocus : undefined}
                className="flex-nowrap rounded-none border-0 border-border px-0 py-3 not-last:border-b"
              >
                <ItemContent className="min-w-0">
                  <ItemTitle className="text-[15px] font-normal wrap-anywhere">{row.title ?? activityName(row.activityType)}</ItemTitle>
                  <ItemDescription className="line-clamp-none text-[13px]">{describe(row, today)}</ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Badge variant="outline" className="text-muted-foreground">
                    {SOURCES[row.source]}
                  </Badge>
                </ItemActions>
              </Item>
            ))}
          </ItemGroup>
          {nextAfter !== null && (
            <div className="flex flex-col items-center gap-3 -mt-3 border-t border-border pt-4">
              {more === 'failed' && (
                <p role="alert" className="text-sm text-muted-foreground">
                  No se pudieron cargar más sesiones
                </p>
              )}
              <Button
                variant="outline"
                aria-disabled={more === 'loading'}
                className="aria-disabled:opacity-50"
                onClick={() => loadMore(nextAfter)}
              >
                {more === 'loading' ? 'Cargando…' : 'Ver más'}
              </Button>
            </div>
          )}
        </CardContent>
      ) : (
        <Empty>
          <EmptyDescription>Aún no hay sesiones</EmptyDescription>
        </Empty>
      )}
    </Card>
  );
}
