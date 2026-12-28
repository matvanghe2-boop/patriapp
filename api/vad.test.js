import { describe, expect, it, vi } from "vitest";
import { _resetCache } from "./_lib/http.js";
import { positionsVendeuses } from "./_lib/sources/amf.js";
import { handler, lireVad } from "./_lib/routes/vad.js";

const sources = {
  identite: async () => ({ isin: "FR0000000001", nom: "EXEMPLE" }),
  positions: async () => ({ totalPct: 0.8, positions: [{ detenteur: "A", pct: 0.8 }], historique: { paliers: [["2026-01-01", 0.8, 1]] } }),
};

describe("positions vendeuses d'un titre", () => {
  it("rend le total et l'historique", async () => {
    expect(await lireVad("EX.PA", sources)).toMatchObject({ etat: "ok", totalPct: 0.8, historique: { paliers: [["2026-01-01", 0.8, 1]] } });
  });

  it("distingue une société hors de Paris, une panne et l'absence de vendeur", async () => {
    expect(await lireVad("SAP.DE", { ...sources, identite: async () => null })).toEqual({ etat: "horsPerimetre" });
    expect(await lireVad("EX.PA", { ...sources, positions: async () => { throw new Error("HTTP 503"); } })).toEqual({ etat: "panne", raison: "HTTP 503" });
    expect(await lireVad("EX.PA", { ...sources, identite: async () => { throw new Error("x"); } })).toEqual({ etat: "panne", raison: "réponse illisible" });
  });

  it("lit Airbus, absent du registre français mais suivi par l'AMF", async () => {
    const positions = vi.fn(sources.positions);
    expect(await lireVad("AIR.PA", { identite: async () => null, positions })).toMatchObject({ etat: "ok" });
    expect(positions).toHaveBeenCalledWith({ isin: "NL0000235190", nom: "AIRBUS" });
  });

  it("une société étrangère sans déclaration relève d'un autre régulateur, pas « aucun vendeur »", async () => {
    const lignes = Array.from({ length: 1200 }, (_, i) => `"F${i}";"L";"X";"0.6";"FR0000000001";"2026-04-30";"2026-05-01";""`).join("\n");
    vi.stubGlobal("fetch", async () => new Response(`entete\n${lignes}`));
    expect(await lireVad("MT.PA", { ...sources, identite: async () => ({ isin: "LU0323134006" }), positions: positionsVendeuses })).toEqual({ etat: "horsPerimetre" });
    vi.unstubAllGlobals();
    _resetCache();
  });

  it("refuse un symbole invalide, et ne garde pas une panne en cache", async () => {
    await expect(handler({ query: { symbol: "../x" } }, {})).rejects.toMatchObject({ statusCode: 400 });
    vi.stubGlobal("fetch", async () => new Response("", { status: 503 }));
    const res = { setHeader: vi.fn(), status: () => res, json: vi.fn() };
    await handler({ query: { symbol: "EX.PA" } }, res);
    expect(res.json).toHaveBeenCalledWith({ etat: "panne", raison: "HTTP 503" });
    expect(res.setHeader).toHaveBeenCalledWith("Cache-Control", "no-store");
    vi.unstubAllGlobals();
  });
});
