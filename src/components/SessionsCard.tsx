import { useId, useState } from 'react';
import { ChevronRightIcon } from 'lucide-react';
import { Link } from 'react-router';
import { cn } from 'cn';
import { activityName } from '@/activity-names';
import type { Training } from '@/api/training';
import { getWorkouts, type WorkoutPage, type WorkoutRow } from '@/api/workouts';
import { SessionExercises } from '@/components/SessionDetail';
import { SessionsHeader } from '@/components/SessionsHeader';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Empty, EmptyDescription } from '@/components/ui/empty';
import { Item, ItemContent, ItemDescription, ItemTitle } from '@/components/ui/item';
import { useKeepPeriod } from '@/hooks/use-period';
import { useWideScreen } from '@/hooks/use-wide-screen';
import { describeSession } from '@/session-text';

const SOURCES: Record<WorkoutRow['source'], string> = { hevy: 'Hevy', hevy_and_watch: 'Hevy y reloj', watch: 'Reloj' };

/** React calls it when the row appears. */
const takeFocus = (row: HTMLElement | null) => row?.focus();

interface SessionsCardProps {
  sessions: WorkoutPage;
  /** Receives the page that follows the session `after`. */
  onMore: (next: WorkoutPage, after: string) => void;
  hevy: Training['hevy'];
  /** Brings the new data after syncing Hevy. */
  onSynced: () => Promise<void>;
  /** How many times it was synced. */
  synced: number;
  /** The open session, or '' when none is. */
  openId: string;
  onOpen: (id: string) => void;
  className?: string;
}

/** Every session, newest first, 20 at a time. On a phone a session of Hevy opens in its place; from lg, next to the list. */
export function SessionsCard({ sessions, onMore, hevy, onSynced, synced, openId, onOpen, className }: SessionsCardProps) {
  const { items, nextAfter } = sessions;
  const titleId = useId();
  const [more, setMore] = useState<'idle' | 'loading' | 'failed'>('idle');
  const [firstNew, setFirstNew] = useState<string>();
  const wide = useWideScreen();

  async function loadMore(after: string) {
    // The button is not disabled while it loads, so the keyboard does not lose its place.
    if (more === 'loading') return;
    setMore('loading');
    try {
      const next = await getWorkouts(after);
      onMore(next, after);
      setFirstNew(next.items[0]?.id);
      setMore('idle');
    } catch {
      setMore('failed');
    }
  }

  return (
    <Card className={className}>
      <SessionsHeader titleId={titleId} hevy={hevy} sessions={sessions} onSynced={onSynced} />
      {items.length > 0 ? (
        <CardContent>
          <Accordion type="single" collapsible value={openId} onValueChange={onOpen} role="list" aria-labelledby={titleId}>
            {items.map((row) => (
              <AccordionItem
                key={row.id}
                value={row.id}
                role="listitem"
                // After "Ver más" the first new row has the focus.
                tabIndex={-1}
                ref={row.id === firstNew ? takeFocus : undefined}
                className="border-border outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 has-aria-[current=true]:border-transparent"
              >
                {wide || row.source === 'watch' ? (
                  <SessionItem row={row} open={row.id === openId} />
                ) : (
                  <>
                    {/* The arrow of shadcn points down when closed; here that means open. */}
                    <AccordionTrigger className="items-center gap-3 py-3 font-normal hover:no-underline [&>svg]:translate-y-0 [&>svg]:-rotate-90 [&[data-state=open]>svg]:rotate-0">
                      <SessionLine row={row} />
                    </AccordionTrigger>
                    <AccordionContent>
                      <SessionExercises id={row.id} synced={synced} />
                    </AccordionContent>
                  </>
                )}
              </AccordionItem>
            ))}
          </Accordion>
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

/** What a session is, for any kind of row. */
function SessionLine({ row, open = false }: { row: WorkoutRow; open?: boolean }) {
  return (
    <>
      <ItemContent className="min-w-0">
        <ItemTitle className={cn('text-[15px] font-normal wrap-anywhere', open && 'font-semibold')}>
          {row.title ?? activityName(row.activityType)}
        </ItemTitle>
        <ItemDescription className="line-clamp-none text-[13px]">{describeSession(row)}</ItemDescription>
      </ItemContent>
      <Badge variant="outline" className="border-border text-muted-foreground">
        {SOURCES[row.source]}
      </Badge>
    </>
  );
}

/** A row that opens next to the list, or one of the watch, which has nothing to open. */
function SessionItem({ row, open }: { row: WorkoutRow; open: boolean }) {
  const keep = useKeepPeriod();
  if (row.source === 'watch') {
    return (
      <Item size="sm" className="flex-nowrap gap-3 border-0 px-0">
        <SessionLine row={row} />
        {/* The place of the arrow, so all the labels end at the same point. */}
        <span className="w-4 shrink-0" />
      </Item>
    );
  }
  return (
    <Item
      asChild
      size="sm"
      // Wider than its text, as the current section of the sidebar, whose color it has.
      className="-mx-2 flex-nowrap gap-3 border-0 px-2 aria-[current=true]:bg-sidebar-accent"
    >
      <Link to={keep('/entrenos', { sesion: row.id })} replace preventScrollReset aria-current={open || undefined}>
        <SessionLine row={row} open={open} />
        <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
      </Link>
    </Item>
  );
}
