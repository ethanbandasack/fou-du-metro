import { setTimeout as delay } from "node:timers/promises";

const API = "https://geo.api.gouv.fr/communes";

interface CommuneRecord {
  nom: string;
  code?: string;
  codeDepartement?: string;
}

async function lookup(
  lat: number | string,
  lon: number | string,
  query: string,
  httpError: (status: number) => string,
) {
  const response = await fetch(`${API}?lat=${lat}&lon=${lon}&${query}`);
  if (!response.ok) throw new Error(httpError(response.status));
  const [record] = (await response.json()) as CommuneRecord[];
  return record;
}

/** Refresh the CSV by name only, preserving the original coordinate strings. */
export async function communeAt(lat: string, lon: string): Promise<string> {
  const commune = await lookup(lat, lon, "fields=nom", (status) => `${API} answered ${status} for ${lat},${lon}`);
  if (!commune) throw new Error(`no commune at ${lat},${lon}`);
  if (commune.nom.includes(",")) throw new Error(`commune name with a comma: ${commune.nom}`);
  return commune.nom;
}

/** Imports also need the Paris arrondissement or the département outside Paris. */
export async function placeOf(lat: number, lon: number): Promise<{ commune: string; arrondissement: number }> {
  const get = async (query: string) => {
    for (let attempt = 1; ; attempt++) {
      try {
        return await lookup(lat, lon, query, (status) => `geo.api.gouv.fr: HTTP ${status}`);
      } catch (error) {
        if (attempt >= 4) throw error;
        await delay(1000 * attempt);
      }
    }
  };
  const commune = await get("fields=nom,codeDepartement");
  if (!commune) throw new Error(`no commune at ${lat},${lon}`);
  if (commune.nom !== "Paris") return { commune: commune.nom, arrondissement: Number(commune.codeDepartement) };
  const arrondissement = await get("type=arrondissement-municipal&fields=nom,code");
  return { commune: "Paris", arrondissement: Number(arrondissement.code) - 75100 };
}
