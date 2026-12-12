import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { mapGeometry } from "@/features/map/geometry";
import { MapLayers } from "@/features/map/MapLayers";
import { loadNetwork } from "@/server/loadNetwork";

const geometry = mapGeometry(loadNetwork().lines.filter(line => line.id === "1" || line.id === "2"));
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
