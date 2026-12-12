import { describe, expect, it } from "vitest";
import { formatDuration, utcDay } from "@/domain/format";

it("uses the UTC date for station openings in every time zone", () => {
  expect(utcDay(new Date("2027-01-31T00:30:00+01:00"))).toBe("2027-01-30");
  expect(utcDay(new Date("2027-01-31T01:00:00+01:00"))).toBe("2027-01-31");
});

describe("formatDuration", () => {
  it.each([
    [0, "0:00"],
    [65, "1:05"],
    [3600, "60:00"],
  ])("formats %i seconds as %s", (seconds, expected) => {
    expect(formatDuration(seconds)).toBe(expected);
  });
});
