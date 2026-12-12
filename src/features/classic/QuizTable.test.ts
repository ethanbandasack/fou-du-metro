import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { QuizTable } from "@/features/classic/QuizTable";
import { loadNetwork } from "@/server/loadNetwork";

const lines = loadNetwork().lines.filter((line) => line.id === "9");
const table = (found: string[], openLines?: Set<string>, gameEnded = false) =>
  renderToStaticMarkup(createElement(QuizTable, {
    lines,
    found: new Set(found),
    openLines,
    showAllAnswers: false,
    gameEnded,
    showConnections: true,
    isAuthenticated: false,
  }));

describe("QuizTable", () => {
  it("uses the same found keys as the map and only lists visible connections", () => {
    const html = table(["nation"], new Set(["1", "2"]));
    expect(html).toContain(">Nation<");
    expect(html).not.toContain(">Pont de Sèvres<");
    expect(html).toContain('aria-label="Correspondances : 1, 2"');
    expect(html).not.toContain('title="15"');
  });

  it("reveals missed stations at the end and shows future connections when requested", () => {
    const html = table([], undefined, true);
    expect(html).toContain(">Pont de Sèvres<");
    expect(html).toContain('title="15"');
    expect(html).not.toContain("●●●●●");
  });

  it("collapses a completed line by default", () => {
    const html = table(lines[0].stops.map((stop) => stop.key));
    expect(html).toContain("Développer la ligne");
    expect(html).not.toContain("<table");
  });
});
