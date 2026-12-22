/** Under a chart by weeks with a hollow dot: what it means. */
export function HollowDotNote({ readings }: { readings: 'pesajes' | 'mediciones' }) {
  return (
    <p className="flex items-center gap-2">
      <svg aria-hidden="true" width={10} height={10} className="shrink-0">
        <circle cx={5} cy={5} r={4} strokeWidth={2} className="fill-card stroke-series" />
      </svg>
      Semana con menos de 3 {readings}.
    </p>
  );
}
