import { describe, expect, it } from "vitest";
import { createLineFile, formatLineFile, parseLineFile } from "@/server/lineFiles";

describe("line files", () => {
  it("normalizes the playable order without changing the source identifier or custom fields", () => {
    const file = parseLineFile("metro-1.yaml", "line: 1\nmode: metro\nnote: reviewed\nstations: [Nation]\n");
    expect(file.order).toEqual({ lineId: "1", mode: "METRO", stations: ["Nation"] });
    file.order.stations.push("Bastille");
    expect(formatLineFile(file)).toBe("line: 1\nmode: metro\nnote: reviewed\nstations:\n- Nation\n- Bastille\n");
  });

  it("supports bis aliases and turns station labels into strings", () => {
    const file = parseLineFile("metro-3b.yaml", "line: 3B\nmode: METRO\nstations: [Gambetta, 123]\n");
    expect(file.order).toEqual({ lineId: "3bis", mode: "METRO", stations: ["Gambetta", "123"] });
  });

  it.each(["", "mode: METRO\nstations: []", "line: 1\nmode: bus\nstations: []", "line: 1\nmode: METRO"])(
    "identifies the filename for malformed YAML data %j",
    (source) => {
      expect(() => parseLineFile("bad.yaml", source)).toThrow('bad.yaml: expected "line", a known "mode" and a "stations" list');
    },
  );

  it("creates a named line file with a stable filename and a playable order", () => {
    const file = createLineFile({ lineId: "TER Normandie", mode: "TRAIN" });
    expect(file.name).toBe("train-ter-normandie.yaml");
    file.order.stations.push("Paris Saint-Lazare");
    expect(parseLineFile(file.name, formatLineFile(file)).order).toEqual(file.order);
  });
});
