import type { StopRow } from "@/domain/csv";
import { compareLines, groupByLine, lineColors, lineLabel, type LineColors, type Mode } from "@/domain/lines";
import { normalizeName } from "@/domain/names";

/** A station as served by one line. */
export interface Stop {
  id: string;
  /** Guess identity: stops sharing a key are found together. */
  key: string;
  name: string;
  lineId: string;
  mode: Mode;
  /** 1-based position along the line. */
  order: number;
  lat: number;
  lon: number;
  arrondissement: number;
  commune: string;
  /** ISO date a future stop opens, null when open. */
  opening: string | null;
  /** Other lines reachable at this interchange. */
  connections: string[];
}

export interface Line {
  id: string;
  mode: Mode;
  label: string;
  colors: LineColors;
  /** Ordered along the line. */
  stops: Stop[];
}

/** An interchange: the rows of one official transfer zone, across lines and spellings. */
export interface Station {
  name: string;
  aliases: string[];
  /** Lines serving the zone itself (not those across a corridor). */
  lines: string[];
  lat: number;
  lon: number;
  arrondissement: number;
  historicFigure: boolean;
  colorInName: boolean;
  openedAfter1980: boolean;
  leftBank: boolean;
  /** An RER line serves the zone or a zone linked by a corridor. */
  hasRer: boolean;
  /** A tram line serves the zone or a zone linked by a corridor. */
  hasTram: boolean;
  /** Earliest opening date when every row is a future one, null when open. */
  opening: string | null;
}

export interface Network {
  lines: Line[];
  stations: Station[];
}

/** Station order of one line, as declared in `src/data/lines/*.yaml`. */
export interface LineOrder {
  lineId: string;
  mode: Mode;
  stations: string[];
}

/** Walking link between two transfer zones, named by one station of each (src/data/corridors.json). */
export interface Corridor {
  name1: string;
  name2: string;
}

/** Rows without a zone, and corridor ends, must lie within this box (~1 km). */
const PROXIMITY_DEGREES = 0.01;

const near = (a: StopRow, b: StopRow) =>
  Math.abs(a.lat - b.lat) < PROXIMITY_DEGREES && Math.abs(a.lon - b.lon) < PROXIMITY_DEGREES;

type StationGroup = StopRow[];

export function buildNetwork(input: { rows: StopRow[]; lineOrders: LineOrder[]; corridors: Corridor[] }): Network {
  const groups = groupRows(input.rows);
  const linked = linkGroups(groups, input.corridors);
  const stations: Station[] = [];
  const connections = new Map<StopRow, string[]>();
  for (const group of groups) {
    const neighbors = linked.get(group);
    const reachable = neighbors ? group.concat(...neighbors) : group;
    const lines = [...new Set(reachable.map((row) => row.lineId))];
    for (const row of group) connections.set(row, lines.filter((line) => line !== row.lineId));
    stations.push(toStation(group, reachable));
  }

  return { lines: orderLines(input.rows, input.lineOrders, connections), stations };
}

/** One group per official zone; rows without a zone (future stations) join a nearby group with the same name. */
function groupRows(rows: StopRow[]): StationGroup[] {
  const groups: StationGroup[] = [];
  const byZone = new Map<string, StationGroup>();
  for (const row of rows) {
    const group = row.zone
      ? byZone.get(row.zone)
      : groups.find((g) => g.some((other) => near(other, row) && normalizeName(other.name) === normalizeName(row.name)));
    if (group) {
      group.push(row);
    } else {
      const created = [row];
      groups.push(created);
      if (row.zone) byZone.set(row.zone, created);
    }
  }
  return groups;
}

/** Groups reachable through each corridor (not transitive: a corridor links its two ends only). */
function linkGroups(groups: StationGroup[], corridors: Corridor[]): Map<StationGroup, Set<StationGroup>> {
  const links = new Map<StationGroup, Set<StationGroup>>();
  if (!corridors.length) return links;

  // An alias can designate several zones. Index groups in network order, once per alias.
  const byName = new Map<string, Set<StationGroup>>();
  for (const group of groups) {
    for (const row of group) {
      const key = normalizeName(row.name);
      byName.set(key, (byName.get(key) ?? new Set<StationGroup>()).add(group));
    }
  }
  const link = (from: StationGroup, to: StationGroup) =>
    links.set(from, (links.get(from) ?? new Set<StationGroup>()).add(to));
  for (const { name1, name2 } of corridors) {
    const first = byName.get(normalizeName(name1));
    const second = byName.get(normalizeName(name2));
    if (!first || !second) continue;
    for (const a of first) {
      for (const b of second) {
        if (a !== b && near(a[0], b[0])) {
          link(a, b);
          link(b, a);
        }
      }
    }
  }
  return links;
}

function orderLines(rows: StopRow[], lineOrders: LineOrder[], connections: Map<StopRow, string[]>): Line[] {
  const byLine = groupByLine(rows);
  return lineOrders
    .map((lineOrder): Line => {
      const byKey = new Map<string, StopRow>();
      for (const row of byLine.get(lineOrder.lineId) ?? []) {
        if (row.mode === lineOrder.mode) byKey.set(normalizeName(row.name), row);
      }
      const stops = lineOrder.stations
        .map((name) => byKey.get(normalizeName(name)))
        .filter((row): row is StopRow => row !== undefined)
        .map((row, index, listed) => {
          if (listed.indexOf(row) !== index) throw new Error(`Line ${lineOrder.lineId} lists ${row.name} twice`);
          return toStop(row, index + 1, connections.get(row) ?? []);
        });
      return {
        id: lineOrder.lineId,
        mode: lineOrder.mode,
        label: lineLabel(lineOrder.mode, lineOrder.lineId),
        colors: lineColors(lineOrder.lineId),
        stops,
      };
    })
    .sort(compareLines);
}

function toStop(row: StopRow, order: number, connections: string[]): Stop {
  return {
    id: `${row.mode}-${row.lineId}-${row.name}`,
    key: normalizeName(row.name),
    name: row.name,
    lineId: row.lineId,
    mode: row.mode,
    order,
    lat: row.lat,
    lon: row.lon,
    arrondissement: row.arrondissement,
    commune: row.commune,
    opening: row.opening,
    connections,
  };
}

function toStation(group: StationGroup, reachable: StopRow[]): Station {
  const [first] = group;
  return {
    name: first.name,
    aliases: [...new Set(group.map((row) => row.name))],
    lines: [...new Set(group.map((row) => row.lineId))],
    lat: first.lat,
    lon: first.lon,
    arrondissement: first.arrondissement,
    historicFigure: first.historicFigure,
    colorInName: first.colorInName,
    openedAfter1980: first.openedAfter1980,
    leftBank: first.leftBank,
    hasRer: reachable.some((row) => row.mode === "RER"),
    hasTram: reachable.some((row) => row.mode === "TRAMWAY"),
    opening: group.some((row) => !row.opening) ? null : group.map((row) => row.opening!).sort()[0],
  };
}
