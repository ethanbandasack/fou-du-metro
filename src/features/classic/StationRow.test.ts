import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import type { Stop } from "@/domain/network";
import { StationRow } from "@/features/classic/StationRow";

const stop: Stop = {
  id: "J-Saint-Lazare", key: "saintlazare", name: "Saint-Lazare", mode: "TRANSILIEN", lineId: "J",
  order: 1, lat: 48.876, lon: 2.325, arrondissement: 8, commune: "Paris", opening: null,
  connections: ["TER Normandie", "A", "TER Grand-Est", "15"],
};

const row = (props: Partial<ComponentProps<typeof StationRow>>) =>
  renderToStaticMarkup(createElement(StationRow, {
    stop, guessed: false, reveal: false, gameEnded: false, showConnections: true, ...props,
  }));

it("keeps all connection names accessible while sharing one badge per short id", () => {
  const html = row({ openLines: new Set(["TER Normandie", "A", "TER Grand-Est"]) });
  expect(html).toContain('aria-label="Correspondances : TER Normandie, A, TER Grand-Est"');
  expect(html.match(/>TER</g)).toHaveLength(1);
  expect(html).toContain('title="TER Grand-Est"');
  expect(html).not.toContain('title="15"');
  expect(row({ openLines: new Set() })).toContain('aria-label="Correspondances : aucune"');
  expect(row({ showConnections: false })).not.toContain("Correspondances");
});

it("distinguishes hidden, revealed, missed and guessed stations", () => {
  expect(row({})).toContain("●●●●●");
  expect(row({ reveal: true })).toMatch(/text-blue-600[^>]*>Saint-Lazare/);
  expect(row({ gameEnded: true })).toMatch(/text-red-600[^>]*>Saint-Lazare/);
  expect(row({ guessed: true, gameEnded: true })).toMatch(/text-green-600[^>]*>Saint-Lazare/);
});
