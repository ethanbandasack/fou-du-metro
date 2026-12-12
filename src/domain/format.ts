/** ISO date used for comparing station openings across clients and maintenance scripts. */
export function utcDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** "m:ss", minutes unbounded. */
export function formatDuration(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}
