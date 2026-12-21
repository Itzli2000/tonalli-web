import { useId, type CSSProperties } from 'react';
import { cn } from 'cn';
import styles from './AnimatedLogo.module.css';
import { FEET, VIEW_BOX } from './logo-paths';

const [x, y, width, height] = VIEW_BOX.split(' ');
const BOX = { x, y, width, height };

/**
 * The mark, drawn once when it appears, one foot after the other (3.5 s). For each foot: the edge, the
 * sole with its toes, and the arch. With reduced motion it is the finished mark from the start.
 */
export function AnimatedLogo({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox={VIEW_BOX} aria-hidden="true" className={cn(styles.logo, className)}>
      {FEET.map(({ sole, arch, toes }, foot) => (
        <g key={sole} style={{ '--start': `${foot * 0.7}s` } as CSSProperties}>
          {/* In a mask, white is what stays and black is what is cut out. */}
          <mask id={`${id}-${foot}`} maskUnits="userSpaceOnUse" {...BOX}>
            <rect {...BOX} fill="white" />
            <path className={styles.hole} fill="black" d={arch} />
          </mask>
          <g className={styles.sole}>
            <path className={styles.fill} mask={`url(#${id}-${foot})`} d={sole} />
          </g>
          <path className={styles.edge} pathLength="1" d={sole} />
          {toes.map((toe, order) => (
            <path key={toe} className={styles.toe} style={{ '--order': order } as CSSProperties} d={toe} />
          ))}
          <path className={styles.carve} pathLength="1" d={arch} />
        </g>
      ))}
    </svg>
  );
}
