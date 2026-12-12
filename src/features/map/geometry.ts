import { fitViewBox, lineSegments, type Point } from "@/domain/geo";
import type { Line, Stop } from "@/domain/network";

interface PlacedStop extends Point {
  stop: Stop;
  color: string;
}

interface LinePath {
  id: string;
  color: string;
  points: string;
}

/** Project each stop once per selection. A branch jump breaks the path but keeps the stop order. */
export function mapGeometry(lines: readonly Line[]) {
  const paths: LinePath[] = [];
  const stops: PlacedStop[] = [];
  const labels = new Map<string, PlacedStop>();

  for (const line of lines) {
    const color = line.colors.background;
    const segments = lineSegments(line.stops);
    segments.forEach((segment, i) => {
      const points = segment.map(p => `${p.x},${p.y}`).join(" ");
      paths.push({ id: `${line.id}-${i}`, color, points });
    });

    const points = segments.flat();
    line.stops.forEach((stop, i) => {
      const placed = { stop, color, ...points[i] };
      stops.push(placed);
      if (!labels.has(stop.key)) labels.set(stop.key, placed);
    });
  }

  const initialView = fitViewBox(stops, { margin: 1, trim: 0.02 });
  return { paths, stops, labels: [...labels.values()], initialView };
}

export type MapGeometry = ReturnType<typeof mapGeometry>;
