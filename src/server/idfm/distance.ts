export interface Located {
  lat: number;
  lon: number;
}

/** Preserve the local scale used for IDFM matching and station placement. */
export function distanceKm(a: Located, b: Located): number {
  return Math.hypot((a.lat - b.lat) * 110.574, (a.lon - b.lon) * 73.3);
}
