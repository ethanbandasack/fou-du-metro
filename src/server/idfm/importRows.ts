import type { StopRow } from "@/domain/csv";
import { groupByLine } from "@/domain/lines";
import { normalizeName } from "@/domain/names";
import { isOpen } from "@/domain/selection";
import { distanceKm } from "@/server/idfm/distance";
import type { OfficialStop } from "@/server/idfm/official";

/** Reuse local annotations for the same zone, then try a nearby station with the same name. */
export function findTemplate(rows: StopRow[], stop: OfficialStop): StopRow | undefined {
  const sameZone = stop.zdcId && rows.find((row) => row.zone === stop.zdcId);
  if (sameZone) return sameZone;
  const name = normalizeName(stop.name);
  return rows.find((row) => distanceKm(row, stop) < 1 && normalizeName(row.name) === name);
}

type StationDetails = Pick<StopRow, "commune" | "arrondissement"> &
  Partial<Pick<StopRow, "historicFigure" | "colorInName" | "openedAfter1980" | "leftBank">>;

/** The importer assigns the final position after adding all newcomers to the line. */
export function importedRow(stop: OfficialStop, details: StationDetails, today: string): StopRow {
  return {
    name: stop.name,
    lineId: stop.lineId,
    mode: stop.mode,
    order: 0,
    lat: stop.lat,
    lon: stop.lon,
    arrondissement: details.arrondissement,
    historicFigure: details.historicFigure ?? false,
    colorInName: details.colorInName ?? false,
    openedAfter1980: details.openedAfter1980 ?? (stop.openedOn === null || stop.openedOn >= "1981"),
    leftBank: details.leftBank ?? false,
    commune: details.commune,
    zone: stop.zdcId,
    opening: isOpen(stop.openedOn, today) ? null : stop.openedOn,
  };
}

/** A renamed terminus within 300 m is already on the line. */
export function missingProjectStops(rows: StopRow[], planned: OfficialStop[]): OfficialStop[] {
  const byLine = groupByLine(rows);
  return planned.filter((stop) => {
    const name = normalizeName(stop.name);
    return !byLine.get(stop.lineId)?.some((row) => normalizeName(row.name) === name || distanceKm(row, stop) < 0.3);
  });
}
