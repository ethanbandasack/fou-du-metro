import { isMetroLine } from "@/domain/lines";
import { normalizeName, simplifyName } from "@/domain/names";
import type { Station } from "@/domain/network";

/** Keep network order for cards and a separate alphabetical index for suggestions. */
export function indexMetroStations(allStations: Station[]) {
  const stations = allStations.filter((station) => station.lines.some(isMetroLine));
  const answers = stations.map(({ name, aliases }) => ({ key: name, names: aliases }));
  const byName = new Map<string, Station>();
  for (const station of stations) {
    if (!byName.has(station.name)) byName.set(station.name, station);
  }

  // Dropping "Gare de" can change a prefix match, but never adds a substring to an alias.
  const search = stations
    .map((station) => ({
      station,
      name: [simplifyName(station.name), normalizeName(station.name)],
      aliases: station.aliases.map(simplifyName),
    }))
    .sort((a, b) => a.station.name.localeCompare(b.station.name));

  function suggest(input: string, limit = 8): Station[] {
    const query = simplifyName(input);
    if (input.trim().length < 2 || !query) return [];
    const prefixes: Station[] = [];
    const others: Station[] = [];
    for (const { station, name, aliases } of search) {
      if (!aliases.some((form) => form.includes(query))) continue;
      if (name.some((form) => form.startsWith(query))) prefixes.push(station);
      else others.push(station);
    }
    return [...prefixes, ...others].slice(0, limit);
  }

  return { stations, answers, byName, suggest };
}
