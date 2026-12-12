import { expect, it } from "vitest";
import { distanceKm } from "@/server/idfm/distance";

it("keeps the IDFM latitude and longitude scales for distance thresholds", () => {
  const origin = { lat: 48.85, lon: 2.35 };
  const offset = { lat: origin.lat + 3 / 110.574, lon: origin.lon - 4 / 73.3 };
  expect(distanceKm(origin, offset)).toBeCloseTo(5, 10);
  expect(distanceKm(offset, origin)).toBeCloseTo(5, 10);
  expect(distanceKm(origin, origin)).toBe(0);
});
