import { parseOfficialLines, parseOfficialStops, parseProjectStops } from "@/server/idfm/official";

// Île-de-France Mobilités open data, Opendatasoft Explore API v2.1. See docs/DATA-SOURCES.md.
const IDFM_API = "https://data.iledefrance-mobilites.fr/api/explore/v2.1/catalog/datasets";
const RAIL_MODES = 'transportmode in ("metro", "rail", "tram", "funicular", "cableway")';

async function fetchExport(dataset: string, where?: string): Promise<unknown[]> {
  const query = where ? `?where=${encodeURIComponent(where)}` : "";
  const response = await fetch(`${IDFM_API}/${dataset}/exports/json${query}`);
  if (!response.ok) throw new Error(`${dataset}: HTTP ${response.status}`);
  return response.json();
}

export async function fetchOfficialStops() {
  return parseOfficialStops(await fetchExport("emplacement-des-gares-idf"));
}

export async function fetchOfficialLines() {
  return parseOfficialLines(await fetchExport("referentiel-des-lignes", RAIL_MODES));
}

export async function fetchProjectStops(today: string) {
  const stops = await fetchExport("projets_arrets_idf");
  const lines = await fetchExport("projets_lignes_idf");
  return parseProjectStops(stops, lines, today);
}
