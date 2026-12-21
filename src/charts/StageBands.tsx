import { STAGE_PADDING, type PlacedStage } from './stage-bands-geometry';

/** The height of a band, and the room around it. */
export const STAGE_HEIGHT = 22;
const RADIUS = 6;
/** Two stages that follow each other are not one band. */
const SPACE = 1;

/** A rectangle with round corners, but straight on a side cut by the edge of the chart. */
function bandPath({ left, right, cutBefore, continues }: PlacedStage, top: number): string {
  const [l, r] = [left + (cutBefore ? 0 : SPACE), right - (continues ? 0 : SPACE)];
  const bottom = top + STAGE_HEIGHT;
  const radius = Math.min(RADIUS, (r - l) / 2);
  const leftSide = cutBefore
    ? `M${l},${bottom}V${top}`
    : `M${l + radius},${bottom}A${radius},${radius} 0 0 1 ${l},${bottom - radius}V${top + radius}A${radius},${radius} 0 0 1 ${l + radius},${top}`;
  const rightSide = continues
    ? `H${r}V${bottom}`
    : `H${r - radius}A${radius},${radius} 0 0 1 ${r},${top + radius}V${bottom - radius}A${radius},${radius} 0 0 1 ${r - radius},${bottom}`;
  return `${leftSide}${rightSide}Z`;
}

/** One row of bands, one color for every kind: the name tells them apart. */
export function StageBands({ stages, top }: { stages: PlacedStage[]; top: number }) {
  return (
    <g aria-hidden="true">
      {stages.map((stage) => (
        <g key={stage.id} data-testid="stage" data-continues={stage.continues}>
          <path d={bandPath(stage, top)} className="fill-accent" />
          {stage.text && (
            <text x={stage.left + STAGE_PADDING} y={top + 15} className="fill-accent-foreground">
              {stage.text}
            </text>
          )}
        </g>
      ))}
    </g>
  );
}
