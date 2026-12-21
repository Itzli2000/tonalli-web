/** The figure at the top right of a card, with its unit. */
export function CardFigure({ value, unit }: { value: string; unit: string }) {
  return (
    <p className="text-[22px] leading-tight font-semibold tabular-nums">
      <span>{value}</span>
      <span className="text-sm font-normal text-muted-foreground"> {unit}</span>
    </p>
  );
}
