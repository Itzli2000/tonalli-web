import { Button } from '@/components/ui/button';
import { Empty, EmptyContent, EmptyHeader, EmptyTitle } from '@/components/ui/empty';

interface LoadErrorProps {
  /** The whole sentence: the verb changes with what did not load. */
  title: string;
  onRetry: () => void;
  className?: string;
}

/** What a screen shows in place of the content that did not load, with the way to ask for it again. */
export function LoadError({ title, onRetry, className }: LoadErrorProps) {
  return (
    <Empty role="alert" className={className}>
      <EmptyHeader>
        <EmptyTitle>{title}</EmptyTitle>
      </EmptyHeader>
      <EmptyContent>
        <Button onClick={onRetry}>Reintentar</Button>
      </EmptyContent>
    </Empty>
  );
}
