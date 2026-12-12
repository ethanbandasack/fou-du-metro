import yaml from "js-yaml";
import { isMode, normalizeLineId } from "@/domain/lines";
import type { LineOrder } from "@/domain/network";

/** The importer edits the normalized order and preserves the other fields from the source file. */
export interface LineFile {
  name: string;
  source: Record<string, unknown>;
  order: LineOrder;
}

export function parseLineFile(name: string, text: string): LineFile {
  const source = yaml.load(text) as Record<string, unknown> | null;
  const mode = String(source?.mode ?? "").toUpperCase();
  if (source?.line === undefined || !isMode(mode) || !Array.isArray(source.stations)) {
    throw new Error(`${name}: expected "line", a known "mode" and a "stations" list`);
  }
  const order = { lineId: normalizeLineId(String(source.line)), mode, stations: source.stations.map(String) };
  return { name, source, order };
}

export function createLineFile({ lineId, mode }: Pick<LineOrder, "lineId" | "mode">): LineFile {
  const name = `${mode.toLowerCase()}-${lineId.toLowerCase().replace(/\s+/g, "-")}.yaml`;
  return { name, source: { line: lineId, mode }, order: { lineId, mode, stations: [] } };
}

export function formatLineFile({ source, order }: LineFile): string {
  return yaml.dump({ ...source, stations: order.stations }, { noArrayIndent: true, lineWidth: -1 });
}
