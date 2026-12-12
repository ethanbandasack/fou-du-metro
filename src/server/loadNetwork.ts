import fs from "node:fs";
import path from "node:path";
import { parseStationsCsv, type StopRow } from "@/domain/csv";
import { buildNetwork, type Corridor, type LineOrder, type Network } from "@/domain/network";
import { parseLineFile } from "@/server/lineFiles";

const DEFAULT_DATA_DIR = path.join(process.cwd(), "src/data");

/** Retain the YAML sources for maintenance scripts that edit line files. */
export function readDataFiles(dataDir: string = DEFAULT_DATA_DIR) {
  const rows = parseStationsCsv(fs.readFileSync(path.join(dataDir, "stations.csv"), "utf8"));
  const { corridors } = JSON.parse(fs.readFileSync(path.join(dataDir, "corridors.json"), "utf8")) as {
    corridors: Corridor[];
  };
  const linesDir = path.join(dataDir, "lines");
  const lineFiles = fs
    .readdirSync(linesDir)
    .filter((file) => file.endsWith(".yaml"))
    .map((file) => parseLineFile(file, fs.readFileSync(path.join(linesDir, file), "utf8")));
  return { rows, lineFiles, corridors };
}

export function loadSources(dataDir: string = DEFAULT_DATA_DIR): {
  rows: StopRow[];
  lineOrders: LineOrder[];
  corridors: Corridor[];
} {
  const { rows, lineFiles, corridors } = readDataFiles(dataDir);
  return { rows, lineOrders: lineFiles.map((file) => file.order), corridors };
}

export function loadNetwork(dataDir: string = DEFAULT_DATA_DIR): Network {
  return buildNetwork(loadSources(dataDir));
}
