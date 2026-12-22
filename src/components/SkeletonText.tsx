import { cn } from 'cn';
import { Skeleton } from '@/components/ui/skeleton';

/**
 * A bar as wide as `text`, which wraps where the text would, so its box is as high as the real one at any width.
 * The text is drawn by CSS: it is not in the page for a search or a screen reader.
 */
export function SkeletonText({ text, className }: { text: string; className?: string }) {
  return (
    <Skeleton
      aria-hidden="true"
      data-text={text}
      className={cn('inline box-decoration-clone text-transparent before:content-[attr(data-text)]', className)}
    />
  );
}
