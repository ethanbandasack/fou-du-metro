import type { StopRow } from "@/domain/csv";
import { utcDay } from "@/domain/format";
import { groupByLine, lineColors } from "@/domain/lines";
import { simplifyName } from "@/domain/names";
import { isOpen } from "@/domain/selection";
import { distanceKm } from "@/server/idfm/distance";
import type { OfficialLine, OfficialStop } from "@/server/idfm/official";

/** Differences between the local data and IDFM open data. */
export interface Audit {
  /** Local stops with no official counterpart on the same line. */
  unmatched: { lineId: string; name: string }[];
  /** Official stops with no local counterpart. */
  missing: { lineId: string; name: string }[];
  /** Rows whose stored transfer zone differs from the official one (run npm run data:zones). */
  zones: { lineId: string; name: string; local: string; official: string }[];
  /** Local line colors that differ from the official web colors. */
  colors: { lineId: string; local: string; official: string }[];
}

const MAX_MATCH_KM = 1.5;
const MIN_MATCH_SCORE = -0.5;
const EXACT_NAME_SCORE = 3;
const STOP_WORDS = new Set(["de", "la", "le", "les", "du", "des", "d", "l", "gare", "et"]);

const bare = (name: string) => simplifyName(name.replace(/\([^)]*\)/g, ""));
const words = (name: string) =>
  new Set(name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").match(/[a-z0-9]+/g)?.filter((w) => !STOP_WORDS.has(w)));

/** 3 for the same name, 2 when one contains the other, otherwise the share of shared words. */
function nameSimilarity(local: string, official: string): number {
  if (local === official) return EXACT_NAME_SCORE;
  const [a, b] = [bare(local), bare(official)];
  if (a === b) return EXACT_NAME_SCORE;
  if (a.includes(b) || b.includes(a)) return 2;
  const localWords = words(local);
  const shared = [...words(official)].filter((w) => localWords.has(w)).length;
  return shared / Math.max(1, localWords.size);
}

/**
 * Pairs each local row with the official stop of the same line that best fits its name and position.
 * Future rows are left out: the official data lists open stations only.
 */
export function matchRows(
  rows: StopRow[],
  official: OfficialStop[],
  today = utcDay(new Date()),
): Map<StopRow, OfficialStop> {
  const matches = new Map<StopRow, OfficialStop>();
  const byLine = groupByLine(official);
  for (const row of rows) {
    if (!isOpen(row.opening, today)) continue;
    let best: OfficialStop | undefined;
    let bestScore = MIN_MATCH_SCORE;
    for (const stop of byLine.get(row.lineId) ?? []) {
      const distance = distanceKm(row, stop);
      // Ties keep the earlier stop. Skip even the name lookup if a perfect match cannot win.
      if (distance > MAX_MATCH_KM || EXACT_NAME_SCORE - distance <= bestScore) continue;
      const score = nameSimilarity(row.name, stop.name) - distance;
      if (score > bestScore) [best, bestScore] = [stop, score];
    }
    if (best) matches.set(row, best);
  }
  return matches;
}

/** Only open stops missing from the official network are reported or removed. */
export function unmatchedRows(rows: StopRow[], matches: ReadonlyMap<StopRow, OfficialStop>, today: string): StopRow[] {
  return rows.filter((row) => isOpen(row.opening, today) && !matches.has(row));
}

/**
 * Official stops with no local counterpart: unmatched, and neither a duplicate record nor a zone
 * the line already serves locally under another name.
 */
export function missingStops(rows: StopRow[], official: OfficialStop[], matched: Set<OfficialStop>): OfficialStop[] {
  const served = new Set(rows.map((row) => `${row.lineId}|${row.zone}`));
  return official.filter((stop) => {
    const key = `${stop.lineId}|${stop.zdcId}`;
    if (matched.has(stop) || served.has(key)) return false;
    served.add(key);
    return true;
  });
}

export function auditNetwork(
  input: { rows: StopRow[]; official: OfficialStop[]; officialLines: OfficialLine[] },
  today = utcDay(new Date()),
): Audit {
  const { rows, official, officialLines } = input;
  const matches = matchRows(rows, official, today);
  const matched = new Set(matches.values());
  const localLines = new Set(rows.map((row) => row.lineId));

  const zones = rows.flatMap((row) => {
    const officialZone = matches.get(row)?.zdcId;
    return officialZone && officialZone !== row.zone
      ? [{ lineId: row.lineId, name: row.name, local: row.zone, official: officialZone }]
      : [];
  });

  const colors = officialLines.flatMap(({ lineId, active, colors: expected }) => {
    if (!active || !localLines.has(lineId)) return [];
    const actual = lineColors(lineId);
    const [local, wanted] = [`${actual.background} / ${actual.text}`, `${expected.background} / ${expected.text}`];
    return local === wanted ? [] : [{ lineId, local, official: wanted }];
  });

  return {
    unmatched: unmatchedRows(rows, matches, today).map(({ lineId, name }) => ({ lineId, name })),
    missing: missingStops(rows, official, matched).map(({ lineId, name }) => ({ lineId, name })),
    zones,
    colors,
  };
}

/** Plain-text report, French like the rest of the user-facing output. */
export function formatAudit(audit: Audit, limit = 30): string {
  const section = <T,>(title: string, items: T[], line: (item: T) => string) =>
    [
      `## ${title} : ${items.length}`,
      ...items.slice(0, limit).map((item) => `- ${line(item)}`),
      ...(items.length > limit ? [`- … et ${items.length - limit} de plus`] : []),
    ].join("\n");
  return [
    "# Audit des données (source : Île-de-France Mobilités open data)",
    section("Gares locales sans équivalent officiel", audit.unmatched, (s) => `${s.lineId} · ${s.name}`),
    section("Gares officielles absentes localement", audit.missing, (s) => `${s.lineId} · ${s.name}`),
    section("Zones de correspondance à mettre à jour", audit.zones, (z) => `${z.lineId} · ${z.name} : local ${z.local || "(vide)"} / officiel ${z.official}`),
    section("Couleurs différentes", audit.colors, (c) => `${c.lineId} : local ${c.local} / officiel ${c.official}`),
  ].join("\n\n");
}
