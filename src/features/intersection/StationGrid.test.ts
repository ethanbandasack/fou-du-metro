import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StationGrid } from "@/features/intersection/StationGrid";

const byName = new Map([
  ["Châtelet", { aliases: ["Châtelet"], lines: ["1", "4"] }],
  ["Saint-Lazare", { aliases: ["Saint-Lazare", "Paris Saint-Lazare"], lines: ["3", "J"] }],
  ["Nation", { aliases: ["Nation"], lines: ["1", "A"] }],
]);
const grid = (found: string[], revealed = false, targets = [...byName.keys()]) =>
  renderToStaticMarkup(createElement(StationGrid, { byName, targets, found: new Set(found), revealed }));

describe("StationGrid", () => {
  it("shows found stations in network order and a placeholder for every missing one", () => {
    const html = grid(["Nation", "Châtelet"]);
    expect(html).toMatch(/Châtelet.*Nation.*●●●●●/);
    expect(html).not.toContain("Saint-Lazare");
    expect(html.match(/●●●●●/g)).toHaveLength(1);
  });

  it("reveals aliases and the supported line badges without crediting a find", () => {
    const html = grid(["Nation"], true);
    expect(html).toContain("Paris Saint-Lazare");
    expect(html).toContain('title="A"');
    expect(html).not.toContain('title="J"');
    expect(html).not.toContain("●●●●●");
    expect(html).not.toContain("Quiz terminé");
  });

  it("distinguishes an empty intersection from a completed one", () => {
    expect(grid([], false, [])).toContain("Intersection vide");
    expect(grid([], false, [])).not.toContain("Quiz terminé");
    expect(grid([...byName.keys()])).toContain("Quiz terminé");
  });
});
