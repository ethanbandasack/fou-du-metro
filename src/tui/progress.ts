import { simplifyName } from "@/domain/names";
import type { Line, Stop } from "@/domain/network";

export const GROUPING_LABELS = {
  global: "Global",
  line: "Ligne",
  arrondissement: "Arrondissement",
  commune: "Ville",
  letter: "Lettre",
};
export type Grouping = keyof typeof GROUPING_LABELS;
export const GROUPINGS: readonly Grouping[] = Object.keys(GROUPING_LABELS) as Grouping[];

export interface GroupProgress {
  label: string;
  /**
   * Whether each distinct station is found, along the lines in play (branches one after the other),
   * or alphabetically when grouping by first letter.
   */
  stations: boolean[];
  /** Line color, when grouping by line. */
  color?: string;
}

interface Group {
  label: string;
  order: number | string;
  keys: Set<string>;
  color?: string;
}

/** A session redraws on every keystroke and clock tick. Only new finds or Tab change the rows. */
export function createProgress(lines: Line[]) {
  let previous: { found: ReadonlySet<string>; grouping: Grouping; rows: GroupProgress[] } | undefined;
  return (found: ReadonlySet<string>, grouping: Grouping) => {
    if (previous?.found !== found || previous.grouping !== grouping) {
      previous = { found, grouping, rows: progressBy(lines, found, grouping) };
    }
    return previous.rows;
  };
}

/** Distinct stations found or not, overall or per line, arrondissement, commune or first letter. */
export function progressBy(lines: Line[], found: ReadonlySet<string>, grouping: Grouping): GroupProgress[] {
  const groups = new Map<string, Group>();
  const add = (stop: Stop, label: string, order: number | string = label, line?: Line) => {
    const id = line?.id ?? label;
    const group = groups.get(id) ?? { label, order, color: line?.colors.background, keys: new Set<string>() };
    group.keys.add(stop.key);
    groups.set(id, group);
  };

  if (grouping === "line") {
    lines.forEach((line, index) => {
      for (const stop of line.stops) add(stop, line.label, index, line);
    });
  } else {
    const stops = lines.flatMap((line) => line.stops);
    if (grouping === "letter") stops.sort((a, b) => a.name.localeCompare(b.name, "fr"));
    for (const stop of stops) {
      if (grouping === "global") add(stop, "Total");
      if (grouping === "commune") add(stop, stop.commune);
      if (grouping === "letter") add(stop, simplifyName(stop.name).charAt(0).toUpperCase());
      if (grouping === "arrondissement") {
        const n = stop.arrondissement;
        if (n >= 1 && n <= 20) add(stop, `Paris ${n}${n === 1 ? "er" : "e"}`, n);
        else add(stop, `Hors Paris (${n})`, 100 + n);
      }
    }
  }

  return [...groups.values()]
    .sort((a, b) =>
      typeof a.order === "number" && typeof b.order === "number"
        ? a.order - b.order
        : String(a.order).localeCompare(String(b.order), "fr"),
    )
    .map(({ label, keys, color }) => ({
      label,
      stations: [...keys].map((key) => found.has(key)),
      ...(color ? { color } : {}),
    }));
}
