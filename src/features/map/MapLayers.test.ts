import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { classicSelection } from "@/domain/selection";
import { mapGeometry } from "@/features/map/geometry";
import { MapLayers } from "@/features/map/MapLayers";
import { loadNetwork } from "@/server/loadNetwork";

const network = loadNetwork();
const geometry = mapGeometry(network.lines.filter(line => line.id === "1" || line.id === "2"));
const render = (props: Partial<ComponentProps<typeof MapLayers>>) => renderToStaticMarkup(
  createElement("svg", null, createElement(MapLayers, {
    geometry, width: 10, found: new Set(["nation"]), highlighted: ["nation"], revealAll: false, showUnfound: false,
    ...props,
  })),
);

it("shows each found stop and highlight with a single label below 14 km", () => {
  const html = render({});
  expect(html.match(/<title>Nation<\/title>/g)).toHaveLength(2);
  expect(html.match(/animate-pulse/g)).toHaveLength(2);
  expect(html.match(/<text /g)).toHaveLength(1);
  expect(html).not.toContain("<title>?</title>");
  expect(render({ width: 14 })).not.toContain("<text ");
});

it("keeps unknown dots anonymous until reveal and dims the missed stations", () => {
  const hidden = render({ showUnfound: true });
  expect(hidden).toContain("<title>?</title>");
  expect(hidden).not.toContain("Bastille");
  const revealed = render({ revealAll: true });
  expect(revealed).toContain("<title>Bastille</title>");
  expect(revealed.match(/fill-opacity="0.45"/g)).toHaveLength(geometry.stops.length - 2);
  expect(revealed.match(/<text /g)).toHaveLength(geometry.labels.length);
});

it.each([
  ["2027-01-30", false],
  ["2027-01-31", false],
  ["2026-12-12", true],
] as const)("keeps map dots and labels aligned with the table on %s with future lines %s", (today, includeFuture) => {
  const { lines, answers } = classicSelection(network.lines, {
    selectedModes: ["METRO"], selectedLines: [], today, includeFuture,
  });
  const { stops, labels } = mapGeometry(lines);
  expect(stops.map(point => point.stop)).toEqual(lines.flatMap(line => line.stops));
  expect(labels.map(point => point.stop.key)).toEqual(answers.map(answer => answer.key));
});
