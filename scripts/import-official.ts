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
import yaml from "js-yaml";
import { formatStationsCsv, type StopRow } from "@/domain/csv";
import { utcDay } from "@/domain/format";
import { groupByLine, normalizeLineId } from "@/domain/lines";
import { normalizeName } from "@/domain/names";
import { matchRows, missingStops, unmatchedRows } from "@/server/idfm/audit";
import { fetchOfficialStops, fetchProjectStops } from "@/server/idfm/client";
import { dedupeByZone } from "@/server/idfm/dedupe";
import { findTemplate, importedRow, missingProjectStops } from "@/server/idfm/importRows";
import type { OfficialStop } from "@/server/idfm/official";
import { extendLine } from "@/server/idfm/order";
import { loadSources } from "@/server/loadNetwork";

const DATA = path.join(process.cwd(), "src/data");
const LINES = path.join(DATA, "lines");
const today = utcDay(new Date());

interface LineFile {
  file: string;
  data: { line: string | number; mode: string; stations: string[] };
  changed?: boolean;
}

function readLineFiles(): LineFile[] {
  return fs
    .readdirSync(LINES)
    .filter((f) => f.endsWith(".yaml"))
    .map((f) => ({ file: path.join(LINES, f), data: yaml.load(fs.readFileSync(path.join(LINES, f), "utf8")) as LineFile["data"] }));
}

const sameLine = (file: LineFile, row: { lineId: string; mode: string }) =>
  normalizeLineId(String(file.data.line)) === row.lineId && file.data.mode.toUpperCase() === row.mode;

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
  let { rows } = loadSources();
  const lineFiles = readLineFiles();
  const matches = matchRows(rows, official, today);

  const dropFromLineFile = (gone: StopRow) => {
    const file = lineFiles.find((f) => sameLine(f, gone));
    const stillServed = rows.some((r) => r.lineId === gone.lineId && normalizeName(r.name) === normalizeName(gone.name));
    if (file && !stillServed) {
      file.data.stations = file.data.stations.filter((n) => normalizeName(n) !== normalizeName(gone.name));
      file.changed = true;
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
      let file = lineFiles.find((f) => sameLine(f, newcomers[0]));
      if (!file) {
        const name = `${newcomers[0].mode.toLowerCase()}-${lineId.toLowerCase().replace(/\s+/g, "-")}.yaml`;
        file = { file: path.join(LINES, name), data: { line: lineId, mode: newcomers[0].mode, stations: [] } };
        lineFiles.push(file);
      }
      const located = file.data.stations
        .map((name) => rows.find((r) => r.lineId === lineId && normalizeName(r.name) === normalizeName(name)))
        .filter((r): r is StopRow => r !== undefined);
      file.data.stations = extendLine(located, newcomers).map((r) => r.name);
      file.changed = true;
      for (const row of newcomers) row.order = file.data.stations.indexOf(row.name) + 1;
    }
  };

  if (add) await addStops(missingStops(rows, official, new Set(matches.values())));

  if (projects) {
    const planned = await fetchProjectStops(today);
    await addStops(missingProjectStops(rows, planned));
  }

  fs.writeFileSync(path.join(DATA, "stations.csv"), formatStationsCsv(rows));
  for (const { file, data, changed } of lineFiles) {
    if (changed) fs.writeFileSync(file, yaml.dump(data, { noArrayIndent: true, lineWidth: -1 }));
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
