import { distanceKm, type Located } from "@/server/idfm/distance";

/** Inserts `stop` where it lengthens the path the least (both ends included). */
export function insertByDetour<T extends Located>(order: T[], stop: T): T[] {
  if (order.length === 0) return [stop];
  let best = { index: 0, cost: distanceKm(stop, order[0]) };
  const atEnd = distanceKm(order[order.length - 1], stop);
  if (atEnd < best.cost) best = { index: order.length, cost: atEnd };
  for (let i = 1; i < order.length; i++) {
    const cost = distanceKm(order[i - 1], stop) + distanceKm(stop, order[i]) - distanceKm(order[i - 1], order[i]);
    if (cost < best.cost) best = { index: i, cost };
  }
  return [...order.slice(0, best.index), stop, ...order.slice(best.index)];
}

/** Orders stops of a new line: the two farthest apart first, then cheapest insertion of the rest. */
export function orderByDetour<T extends Located>(stops: T[]): T[] {
  if (stops.length < 3) return [...stops];
  let ends: [T, T] = [stops[0], stops[1]];
  let farthest = distanceKm(...ends);
  for (let i = 0; i < stops.length; i++) {
    for (let j = i + 1; j < stops.length; j++) {
      const distance = distanceKm(stops[i], stops[j]);
      if (distance > farthest) {
        ends = [stops[i], stops[j]];
        farthest = distance;
      }
    }
  }
  return stops.filter((s) => !ends.includes(s)).reduce<T[]>(insertByDetour, ends);
}

/** Add stops in order of distance to the original line, preserving the existing station order. */
export function extendLine<T extends Located>(line: T[], additions: T[]): T[] {
  if (line.length === 0) return orderByDetour(additions);
  return additions
    .map((stop) => ({ stop, nearest: Math.min(...line.map((existing) => distanceKm(existing, stop))) }))
    .sort((a, b) => a.nearest - b.nearest)
    .reduce((order, { stop }) => insertByDetour(order, stop), line);
}
