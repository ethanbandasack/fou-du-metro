/**
 * Brings src/data in line with IDFM's emplacement-des-gares-idf:
 *   --add      append official stations missing locally, inserted in their line's order by
 *              smallest detour; curated columns are copied from a local row of the same zone
 *              (or same name nearby), otherwise left at 0 and listed for review
 *   --remove   drop local rows that have no official counterpart on their line
 *   --dedupe   keep one row per line and transfer zone (a station listed twice under two spellings)
 *   --projects add stations of lines and extensions under construction (projets_arrets_idf), with
 *              their estimated opening date and no zone
 * Sources other than --projects come from emplacement-des-gares-idf.
 * Then run `npm test` (the dataset characterization changes on purpose) and `npm run data:audit`.
 *
 * Usage: npm run data:import -- --dedupe --remove --add --projects
 */
import fs from "node:fs";
import path from "node:path";
import { formatStationsCsv, type StopRow } from "@/domain/csv";
import { utcDay } from "@/domain/format";
import { groupByLine } from "@/domain/lines";
import { normalizeName } from "@/domain/names";
import { matchRows, missingStops, unmatchedRows } from "@/server/idfm/audit";
import { fetchOfficialStops, fetchProjectStops } from "@/server/idfm/client";
import { dedupeByZone } from "@/server/idfm/dedupe";
import { findTemplate, importedRow, missingProjectStops } from "@/server/idfm/importRows";
import type { OfficialStop } from "@/server/idfm/official";
import { extendLine } from "@/server/idfm/order";
import { createLineFile, formatLineFile, type LineFile } from "@/server/lineFiles";
import { readDataFiles } from "@/server/loadNetwork";

const DATA = path.join(process.cwd(), "src/data");
const LINES = path.join(DATA, "lines");
const today = utcDay(new Date());

/** Commune and arrondissement (1-20 in Paris, département elsewhere) from geo.api.gouv.fr. */
async function placeOf(lat: number, lon: number): Promise<{ commune: string; arrondissement: number }> {
  const get = async (query: string, attempt = 1): Promise<{ nom: string; code: string; codeDepartement?: string }> => {
    try {
      const response = await fetch(`https://geo.api.gouv.fr/communes?lat=${lat}&lon=${lon}&${query}`);
      if (!response.ok) throw new Error(`geo.api.gouv.fr: HTTP ${response.status}`);
      return ((await response.json()) as { nom: string; code: string; codeDepartement?: string }[])[0];
    } catch (error) {
      if (attempt >= 4) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
      return get(query, attempt + 1);
    }
  };
  const commune = await get("fields=nom,codeDepartement");
  if (!commune) throw new Error(`no commune at ${lat},${lon}`);
  if (commune.nom !== "Paris") return { commune: commune.nom, arrondissement: Number(commune.codeDepartement) };
  const arrondissement = await get("type=arrondissement-municipal&fields=nom,code");
  return { commune: "Paris", arrondissement: Number(arrondissement.code) - 75100 };
}

async function main() {
  const add = process.argv.includes("--add");
  const remove = process.argv.includes("--remove");
  const dedupe = process.argv.includes("--dedupe");
  const projects = process.argv.includes("--projects");
  if (!add && !remove && !dedupe && !projects) throw new Error("pass --dedupe, --remove, --add and/or --projects");

  const official = add || remove ? await fetchOfficialStops() : [];
  const { rows: original, lineFiles } = readDataFiles(DATA);
  let rows = original;
  const changed = new Set<LineFile>();
  const findLine = (row: StopRow) =>
    lineFiles.find(({ order }) => order.lineId === row.lineId && order.mode === row.mode);
  const matches = matchRows(rows, official, today);

  const dropFromLineFile = (gone: StopRow) => {
    const file = findLine(gone);
    const stillServed = rows.some((r) => r.lineId === gone.lineId && normalizeName(r.name) === normalizeName(gone.name));
    if (file && !stillServed) {
      file.order.stations = file.order.stations.filter((n) => normalizeName(n) !== normalizeName(gone.name));
      changed.add(file);
    }
  };

  if (dedupe) {
    const { kept, dropped } = dedupeByZone(rows);
    rows = kept;
    for (const gone of dropped) {
      dropFromLineFile(gone);
      console.log(`- merged ${gone.lineId} · ${gone.name}`);
    }
  }

  if (remove) {
    const unmatched = new Set(unmatchedRows(rows, matches, today));
    rows = rows.filter((row) => !unmatched.has(row));
    for (const gone of unmatched) {
      dropFromLineFile(gone);
      console.log(`- removed ${gone.lineId} · ${gone.name}`);
    }
  }

  const addStops = async (missing: OfficialStop[]) => {
    const added: StopRow[] = [];
    for (const stop of missing) {
      const template = findTemplate(rows, stop);
      const details = template ?? (await placeOf(stop.lat, stop.lon));
      const row = importedRow(stop, details, today);
      added.push(row);
      rows.push(row);
      console.log(`+ added ${row.lineId} · ${row.name}${row.opening ? ` (opens ${row.opening})` : ""}${template ? "" : "  [curated columns to review]"}`);
    }
    for (const [lineId, newcomers] of groupByLine(added)) {
      let file = findLine(newcomers[0]);
      if (!file) {
        file = createLineFile(newcomers[0]);
        lineFiles.push(file);
      }
      const located = file.order.stations
        .map((name) => rows.find((r) => r.lineId === lineId && normalizeName(r.name) === normalizeName(name)))
        .filter((r): r is StopRow => r !== undefined);
      file.order.stations = extendLine(located, newcomers).map((r) => r.name);
      changed.add(file);
      for (const row of newcomers) row.order = file.order.stations.indexOf(row.name) + 1;
    }
  };

  if (add) await addStops(missingStops(rows, official, new Set(matches.values())));

  if (projects) {
    const planned = await fetchProjectStops(today);
    await addStops(missingProjectStops(rows, planned));
  }

  fs.writeFileSync(path.join(DATA, "stations.csv"), formatStationsCsv(rows));
  for (const file of lineFiles) {
    if (changed.has(file)) fs.writeFileSync(path.join(LINES, file.name), formatLineFile(file));
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
