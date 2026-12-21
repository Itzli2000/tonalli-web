import { FEET, VIEW_BOX } from './logo-paths';

const MARK = FEET.flatMap(({ sole, arch, toes }) => [sole, arch, ...toes]).join(' ');

/** The mark, in the color of the text around it. Decorative: the name of the app goes next to it. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox={VIEW_BOX} fill="currentColor" aria-hidden="true" className={className}>
      {/* evenodd leaves the arches empty. */}
      <path fillRule="evenodd" d={MARK} />
    </svg>
  );
}
