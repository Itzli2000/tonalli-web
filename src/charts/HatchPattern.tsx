/** What fills the time without data in every chart. It goes inside the `defs` of an SVG. */
export function HatchPattern({ id }: { id: string }) {
  return (
    <pattern id={id} width={6} height={6} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <line y2={6} className="stroke-muted-foreground opacity-35" strokeWidth={1.5} />
    </pattern>
  );
}
