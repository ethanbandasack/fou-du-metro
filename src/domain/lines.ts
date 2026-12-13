/** Display order of transport modes. */
export const MODES = ["METRO", "TRAMWAY", "CABLE", "RER", "TRANSILIEN", "VAL", "TRAIN"] as const;
export type Mode = (typeof MODES)[number];

const modeOrder = (mode: string) => MODES.findIndex((value) => value === mode);

export function isMode(mode: string): mode is Mode {
  return modeOrder(mode) !== -1;
}

export const MODE_LABELS: Record<Mode, string> = {
  METRO: "Métro",
  TRAMWAY: "Tramway",
  CABLE: "Câble",
  RER: "RER",
  TRANSILIEN: "Transilien",
  VAL: "VAL",
  TRAIN: "Train",
};

export interface LineColors {
  background: string;
  text: string;
}

const LINE_PALETTE: Record<string, LineColors> = {};
const BLACK = "#000000";
const WHITE = "#FFFFFF";

/**
 * Official web colors from IDFM open data (referentiel-des-lignes: colourweb_hexa /
 * textcolourweb_hexa), fetched 2026-11-12. Lines 15–17 use the IDFM project data (projets_lignes_idf).
 * `npm run data:audit` reports any drift.
 */
for (const [background, text, ...lineIds] of [
  ["#FFBE00", BLACK, "1"],
  ["#0055C8", WHITE, "2", "T1"],
  ["#6E6E00", WHITE, "3", "T8", "T10"],
  ["#82C8E6", BLACK, "3bis", "13"],
  ["#A0006E", WHITE, "4", "T2"],
  ["#FF5A00", BLACK, "5", "T3a", "T11"],
  ["#82DC73", BLACK, "6", "7bis"],
  ["#FF82B4", BLACK, "7", "16"],
  ["#D282BE", BLACK, "8"],
  ["#D2D200", BLACK, "9", "17"],
  ["#DC9600", BLACK, "10", "T4"],
  ["#6E491E", WHITE, "11", "T7"],
  ["#00643C", WHITE, "12", "T3b"],
  ["#640082", WHITE, "14", "T5"],
  ["#A50034", WHITE, "15", "T12"],
  ["#00A092", WHITE, "18", "T14"],
  ["#FF0000", WHITE, "T6"],
  ["#3C91DC", WHITE, "T9", "C1"],
  ["#8D653D", WHITE, "T13"],
  ["#EB2132", WHITE, "A"],
  ["#5091CB", WHITE, "B"],
  ["#FFCC30", BLACK, "C"],
  ["#5CC5ED", WHITE, "CDG VAL"],
  ["#008B5B", WHITE, "D"],
  ["#B94E9A", WHITE, "E"],
  ["#AFAFAF", BLACK, "FUNICULAIRE"],
  ["#84653D", WHITE, "H"],
  ["#CEC73D", BLACK, "J"],
  ["#9B9842", WHITE, "K"],
  ["#C4A4CC", BLACK, "L"],
  ["#00B297", WHITE, "N"],
  ["#5EC5ED", WHITE, "ORLYVAL"],
  ["#F58F53", BLACK, "P"],
  ["#F49FB3", BLACK, "R"],
  ["#B6134C", WHITE, "U"],
  ["#9F9825", WHITE, "V"],
]) {
  for (const id of lineIds) LINE_PALETTE[id] = { background, text };
}

const TER: LineColors = { background: "#AAAAAA", text: BLACK };
const UNKNOWN_LINE: LineColors = { background: "#666666", text: WHITE };

/** Source data spells bis lines "3B"/"7B"; the app uses "3bis"/"7bis". */
export function normalizeLineId(raw: string): string {
  const id = raw.trim();
  const bis = /^(\d+)(B|BIS)$/i.exec(id);
  return bis ? `${bis[1]}bis` : id;
}

export function lineColors(lineId: string): LineColors {
  return LINE_PALETTE[lineId] ?? (lineId.startsWith("TER ") ? TER : UNKNOWN_LINE);
}

const SHORT_IDS: Record<string, string> = { "CDG VAL": "CDG", ORLYVAL: "Orly", FUNICULAIRE: "Funi" };

/** Id short enough for a badge: "TER Normandie" -> "TER". */
export function lineShortId(lineId: string): string {
  return lineId.startsWith("TER ") ? "TER" : (SHORT_IDS[lineId] ?? lineId);
}

export function lineLabel(mode: Mode, lineId: string): string {
  return `${MODE_LABELS[mode]} ${lineId}`;
}

export function isMetroLine(lineId: string): boolean {
  return /^\d+(bis)?$/i.test(lineId);
}

/** Keep input order for both lines and their stops, including ties in the official data. */
export function groupByLine<T extends { lineId: string }>(stops: readonly T[]): Map<string, T[]> {
  const lines = new Map<string, T[]>();
  for (const stop of stops) {
    const group = lines.get(stop.lineId);
    if (group) group.push(stop);
    else lines.set(stop.lineId, [stop]);
  }
  return lines;
}

/** Mode display order, then natural order of ids (3 < 3bis < 14, T2 < T10). */
export function compareLines(a: { mode: string; id: string }, b: { mode: string; id: string }): number {
  const byMode = modeOrder(a.mode) - modeOrder(b.mode);
  if (byMode !== 0) return byMode;
  return a.id.localeCompare(b.id, "fr", { numeric: true, sensitivity: "base" });
}
