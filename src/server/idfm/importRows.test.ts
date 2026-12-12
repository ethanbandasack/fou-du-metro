import { describe, expect, it } from "vitest";
import type { StopRow } from "@/domain/csv";
import { findTemplate, importedRow, missingProjectStops } from "@/server/idfm/importRows";
import type { OfficialStop } from "@/server/idfm/official";

const stop: OfficialStop = {
  name: "Nation", lineId: "1", mode: "METRO", lat: 48.85, lon: 2.4, zdcId: "z1", zdcName: "Nation", openedOn: null,
};
const local: StopRow = {
  name: "Gare de Nation", lineId: "2", mode: "METRO", lat: 48.85, lon: 2.401, zone: "z2", order: 4, opening: null,
  commune: "Paris", arrondissement: 12, historicFigure: true, colorInName: false, openedAfter1980: false, leftBank: true,
};

describe("findTemplate", () => {
  it("prefers an official transfer zone over a nearby name", () => {
    const sameZone = { ...local, zone: "z1", name: "Est" };
    expect(findTemplate([local, sameZone], stop)).toBe(sameZone);
  });

  it("falls back to the same normalized name within one kilometre, never an empty zone alone", () => {
    const future = { ...stop, zdcId: "" };
    const other = { ...local, name: "Est", zone: "" };
    expect(findTemplate([other, local], future)).toBe(local);
    expect(findTemplate([other, { ...local, lat: 49 }], future)).toBeUndefined();
  });
});

describe("importedRow", () => {
  it("copies curated flags and place while keeping the new station's identity, coordinates and date", () => {
    const row = importedRow({ ...stop, openedOn: "2027-01-31" }, local, "2026-12-12");
    expect(row).toEqual({
      ...local, name: "Nation", lineId: "1", lon: 2.4, zone: "z1", order: 0, opening: "2027-01-31",
    });
  });

  it.each([
    [null, true, null],
    ["1980-12-31", false, null],
    ["1981-01-01", true, null],
    ["2026-12-12", true, null],
    ["2026-12-13", true, "2026-12-13"],
  ] as const)("derives the default flags and pending opening for %s", (openedOn, openedAfter1980, opening) => {
    const place = { commune: "Paris", arrondissement: 12 };
    expect(importedRow({ ...stop, openedOn }, place, "2026-12-12")).toMatchObject({
      ...place, historicFigure: false, colorInName: false, leftBank: false, openedAfter1980, opening,
    });
  });
});

it("skips a planned stop with the same name or less than 300 metres away on its own line", () => {
  const sameName = { ...stop, lineId: "2", lon: 2.6 };
  const renamed = { ...stop, lineId: "2", name: "Est", lon: local.lon + 0.299 / 73.3 };
  const distinct = { ...renamed, lon: local.lon + 0.301 / 73.3 };
  expect(missingProjectStops([local], [sameName, renamed, distinct, stop])).toEqual([distinct, stop]);
});
