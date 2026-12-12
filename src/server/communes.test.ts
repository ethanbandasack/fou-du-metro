import { setTimeout as delay } from "node:timers/promises";
import { afterEach, describe, expect, it, vi } from "vitest";
import { communeAt, placeOf } from "@/server/communes";

vi.mock("node:timers/promises", () => ({ setTimeout: vi.fn().mockResolvedValue(undefined) }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const api = "https://geo.api.gouv.fr/communes";

describe("communeAt", () => {
  it("uses the original CSV coordinates and requests only the name", async () => {
    const request = vi.fn().mockResolvedValue(Response.json([{ nom: "Puteaux" }]));
    vi.stubGlobal("fetch", request);
    expect(await communeAt("48.890", "2.24")).toBe("Puteaux");
    expect(request).toHaveBeenCalledWith(`${api}?lat=48.890&lon=2.24&fields=nom`);
  });

  it("rejects names that would split the CSV", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json([{ nom: "A,B" }])));
    await expect(communeAt("48.89", "2.24")).rejects.toThrow("commune name with a comma: A,B");
  });

  it("reports a refresh failure with coordinates and no retries", async () => {
    const request = vi.fn().mockResolvedValue(new Response(null, { status: 503 }));
    vi.stubGlobal("fetch", request);
    await expect(communeAt("48.89", "2.24")).rejects.toThrow(`${api} answered 503 for 48.89,2.24`);
    expect(request).toHaveBeenCalledTimes(1);
  });
});

describe("placeOf", () => {
  it("looks up the municipal arrondissement in Paris", async () => {
    const request = vi.fn()
      .mockResolvedValueOnce(Response.json([{ nom: "Paris", codeDepartement: "75" }]))
      .mockResolvedValueOnce(Response.json([{ code: "75112" }]));
    vi.stubGlobal("fetch", request);
    expect(await placeOf(48.85, 2.4)).toEqual({ commune: "Paris", arrondissement: 12 });
    expect(request.mock.calls).toEqual([
      [`${api}?lat=48.85&lon=2.4&fields=nom,codeDepartement`],
      [`${api}?lat=48.85&lon=2.4&type=arrondissement-municipal&fields=nom,code`],
    ]);
  });

  it("retries an interrupted import lookup and uses the département outside Paris", async () => {
    const request = vi.fn().mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(Response.json([{ nom: "Puteaux", codeDepartement: "92" }]));
    vi.stubGlobal("fetch", request);
    expect(await placeOf(48.89, 2.24)).toEqual({ commune: "Puteaux", arrondissement: 92 });
    expect(delay).toHaveBeenCalledWith(1000);
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("stops after the fourth failed import request", async () => {
    const request = vi.fn().mockResolvedValue(new Response(null, { status: 503 }));
    vi.stubGlobal("fetch", request);
    await expect(placeOf(48.89, 2.24)).rejects.toThrow("geo.api.gouv.fr: HTTP 503");
    expect(request).toHaveBeenCalledTimes(4);
    expect(vi.mocked(delay).mock.calls).toEqual([[1000], [2000], [3000]]);
  });

  it("reports an empty result without retrying", async () => {
    const request = vi.fn().mockResolvedValue(Response.json([]));
    vi.stubGlobal("fetch", request);
    await expect(placeOf(48.89, 2.24)).rejects.toThrow("no commune at 48.89,2.24");
    expect(request).toHaveBeenCalledTimes(1);
  });
});
