import { describe, expect, it } from "vitest";
import { fitViewBox, project } from "@/domain/geo";
import type { Line, Stop } from "@/domain/network";
import { mapGeometry } from "@/features/map/geometry";

const stop = (name: string, km: number): Stop => ({
  id: name, name, key: name.toLowerCase(), lineId: "1", mode: "METRO", order: 1, lat: 48.8566, lon: 2.35 + km / 73.3,
  arrondissement: 12, commune: "Paris", opening: null, connections: [],
});
const line = (id: string, color: string, stops: Stop[]): Line => ({
  id, label: id, mode: "METRO", colors: { background: color, text: "#000000" }, stops,
});
const lines = [
  line("1", "#FFBE00", [stop("Nation", 0), stop("A", 1), stop("B", 2), stop("C", 3), stop("D", 20)]),
  line("2", "#0055C8", [stop("Nation", 0.1)]),
];

describe("mapGeometry", () => {
  it("uses each stop's projection for its dot and path, including branch jumps", () => {
    const { paths, stops, initialView } = mapGeometry(lines);
    const points = lines.flatMap(line => line.stops.map(stop => project(stop.lat, stop.lon)));
    expect(stops.map(({ x, y }) => ({ x, y }))).toEqual(points);
    expect(paths.map(path => path.points.split(" ").length)).toEqual([4, 1, 1]);
    expect(paths[1].points).toBe(`${points[4].x},${points[4].y}`);
    expect(paths.map(path => path.color)).toEqual(["#FFBE00", "#FFBE00", "#0055C8"]);
    expect(initialView).toEqual(fitViewBox(points, { margin: 1, trim: 0.02 }));
  });

  it("keeps all interchange dots and only the first label per answer", () => {
    const { stops, labels } = mapGeometry(lines);
    expect(stops.filter(point => point.stop.key === "nation")).toHaveLength(2);
    expect(labels.map(point => point.stop.name)).toEqual(["Nation", "A", "B", "C", "D"]);
    expect(labels[0]).toBe(stops[0]);
  });
});
