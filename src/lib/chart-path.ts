export interface ChartPoint {
  x: number;
  y: number;
}

/**
 * An SVG path through the points as a smooth Catmull-Rom curve, drawn with cubic Bézier segments.
 * The end points stand in for the missing neighbours before the first point and after the last.
 * Fewer than two points give "", since there is no line to draw.
 */
export function smoothPath(pts: readonly ChartPoint[]): string {
  const first = pts[0];
  if (!first || pts.length < 2) return "";
  const at = (i: number) => pts[Math.min(Math.max(i, 0), pts.length - 1)] ?? first;
  let d = `M ${first.x.toFixed(1)} ${first.y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

/** The smooth path closed down to a baseline, for an area fill under the line. "" when there's no line. */
export function areaUnder(pts: readonly ChartPoint[], baselineY: number): string {
  const line = smoothPath(pts);
  const first = pts[0];
  const last = pts.at(-1);
  if (!line || !first || !last) return "";
  return `${line} L ${last.x.toFixed(1)} ${baselineY} L ${first.x.toFixed(1)} ${baselineY} Z`;
}
