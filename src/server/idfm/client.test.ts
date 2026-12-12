import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchOfficialLines, fetchOfficialStops, fetchProjectStops } from "@/server/idfm/client";

const api = "https://data.iledefrance-mobilites.fr/api/explore/v2.1/catalog/datasets";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("IDFM exports", () => {
  it("loads the open network with its transfer zones", async () => {
    const request = vi.fn().mockResolvedValue(Response.json([{
      nom_gares: "Nation", mode: "METRO", indice_lig: "1", geo_point_2d: { lat: 48.85, lon: 2.4 }, id_ref_zdc: 123,
    }]));
    vi.stubGlobal("fetch", request);
    expect(await fetchOfficialStops()).toMatchObject([{ name: "Nation", lineId: "1", zdcId: "123" }]);
    expect(request).toHaveBeenCalledWith(`${api}/emplacement-des-gares-idf/exports/json`);
  });

  it("restricts the line export to the modes in the audit", async () => {
    const request = vi.fn().mockResolvedValue(Response.json([{
      shortname_line: "3B", status: "active", colourweb_hexa: "82c8e6", textcolourweb_hexa: "000000",
    }]));
    vi.stubGlobal("fetch", request);
    expect(await fetchOfficialLines()).toMatchObject([{ lineId: "3bis", active: true }]);
    const filter = 'transportmode in ("metro", "rail", "tram", "funicular", "cableway")';
    expect(request).toHaveBeenCalledWith(`${api}/referentiel-des-lignes/exports/json?where=${encodeURIComponent(filter)}`);
  });

  it("joins planned stops to their operation's opening date", async () => {
    const request = vi.fn()
      .mockResolvedValueOnce(Response.json([{
        nom_arret: "Bagneux", res_com: "METRO 15", id_operati: "A", variante: "0", geo_point_2d: { lat: 48.8, lon: 2.3 },
      }]))
      .mockResolvedValueOnce(Response.json([{ id_operati: "A", mes_estime: "2027-01-31" }]));
    vi.stubGlobal("fetch", request);
    expect(await fetchProjectStops("2026-12-12")).toMatchObject([{ name: "Bagneux", openedOn: "2027-01-31" }]);
    expect(request.mock.calls).toEqual([
      [`${api}/projets_arrets_idf/exports/json`],
      [`${api}/projets_lignes_idf/exports/json`],
    ]);
  });

  it("reports the failing dataset and HTTP status before attempting to parse the response", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("unavailable", { status: 503 })));
    await expect(fetchOfficialStops()).rejects.toThrow("emplacement-des-gares-idf: HTTP 503");
  });
});
