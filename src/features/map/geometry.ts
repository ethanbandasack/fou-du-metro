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
    let index = 0;
    lineSegments(line.stops).forEach((segment, i) => {
      const points = segment.map(p => `${p.x},${p.y}`).join(" ");
      paths.push({ id: `${line.id}-${i}`, color, points });
      for (const point of segment) {
        const stop = line.stops[index++];
        const placed = { stop, color, ...point };
        stops.push(placed);
        if (!labels.has(stop.key)) labels.set(stop.key, placed);
      }
    });
  }

  const initialView = fitViewBox(stops, { margin: 1, trim: 0.02 });
  return { paths, stops, labels: [...labels.values()], initialView };
}

export type MapGeometry = ReturnType<typeof mapGeometry>;
