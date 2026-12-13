import type { StopRow } from "@/domain/csv";
import { compareLines, groupByLine, lineColors, lineLabel, type LineColors, type Mode } from "@/domain/lines";
import { normalizeName } from "@/domain/names";

type StationLocation = Pick<StopRow, "name" | "lat" | "lon" | "arrondissement">;

/** A station as served by one line. */
export interface Stop extends StationLocation {
  id: string;
  /** Guess identity: stops sharing a key are found together. */
  key: string;
  lineId: string;
  mode: Mode;
  /** 1-based position along the line. */
  order: number;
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
export interface Station extends StationLocation {
  aliases: string[];
  /** Lines serving the zone itself (not those across a corridor). */
  lines: string[];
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

type IndexedRow = StopRow & { key: string; connections: string[] };

interface StationGroup {
  index: number;
  rows: IndexedRow[];
  neighbors: Set<IndexedRow[]>;
}

export function buildNetwork(input: { rows: StopRow[]; lineOrders: LineOrder[]; corridors: Corridor[] }): Network {
  const rows: IndexedRow[] = input.rows.map((row) => ({ ...row, key: normalizeName(row.name), connections: [] }));
  const { groups, byName } = groupRows(rows);
  linkGroups(byName, input.corridors);

  const stations: Station[] = [];
  for (const { rows: group, neighbors } of groups) {
    const reachable = neighbors.size ? group.concat(...neighbors) : group;
    const lines = [...new Set(reachable.map((row) => row.lineId))];
    for (const row of group) row.connections = lines.filter((line) => line !== row.lineId);
    stations.push(toStation(group, reachable));
  }
  return { lines: orderLines(rows, input.lineOrders), stations };
}

/** Unzoned stops join the first nearby group with the same name. Corridors use the same alias index. */
function groupRows(rows: IndexedRow[]) {
  const groups: StationGroup[] = [];
  const byZone = new Map<string, StationGroup>();
  const byName = new Map<string, StationGroup[]>();
  for (const row of rows) {
    const named = byName.get(row.key) ?? [];
    let group = row.zone
      ? byZone.get(row.zone)
      : named.find((g) => g.rows.some((other) => other.key === row.key && near(other, row)));
    if (!group) {
      group = { index: groups.length, rows: [], neighbors: new Set() };
      groups.push(group);
      if (row.zone) byZone.set(row.zone, group);
    }
    group.rows.push(row);
    if (!named.includes(group)) {
      named.push(group);
      // An earlier zone can acquire this alias after a later zone did.
      if (named.length > 1) named.sort((a, b) => a.index - b.index);
      byName.set(row.key, named);
    }
  }
  return { groups, byName };
}

/** A corridor adds the rows at its other end, never their onward links. */
function linkGroups(byName: Map<string, StationGroup[]>, corridors: Corridor[]) {
  for (const { name1, name2 } of corridors) {
    const first = byName.get(normalizeName(name1));
    const second = byName.get(normalizeName(name2));
    if (!first || !second) continue;
    for (const a of first) {
      for (const b of second) {
        if (a !== b && near(a.rows[0], b.rows[0])) {
          a.neighbors.add(b.rows);
          b.neighbors.add(a.rows);
        }
      }
    }
  }
}

function orderLines(rows: IndexedRow[], lineOrders: LineOrder[]): Line[] {
  const byLine = groupByLine(rows);
  return lineOrders
    .map(({ lineId, mode, stations }): Line => {
      const byKey = new Map<string, IndexedRow>();
      for (const row of byLine.get(lineId) ?? []) {
        if (row.mode === mode) byKey.set(row.key, row);
      }
      const stops = stations
        .map((name) => byKey.get(normalizeName(name)))
        .filter((row) => row !== undefined)
        .map((row, index, listed) => {
          if (listed.indexOf(row) !== index) throw new Error(`Line ${lineId} lists ${row.name} twice`);
          return toStop(row, index + 1);
        });
      return { id: lineId, mode, label: lineLabel(mode, lineId), colors: lineColors(lineId), stops };
    })
    .sort(compareLines);
}

function toStop(row: IndexedRow, order: number): Stop {
  return {
    id: `${row.mode}-${row.lineId}-${row.name}`,
    key: row.key,
    name: row.name,
    lineId: row.lineId,
    mode: row.mode,
    order,
    lat: row.lat,
    lon: row.lon,
    arrondissement: row.arrondissement,
    commune: row.commune,
    opening: row.opening,
    connections: row.connections,
  };
}

function toStation(group: IndexedRow[], reachable: IndexedRow[]): Station {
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
