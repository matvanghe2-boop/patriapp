import { afterEach, expect, it, vi } from "vitest";
import { _resetCache } from "./_lib/http.js";
import { handler } from "./_lib/routes/search.js";

afterEach(() => {
  vi.unstubAllGlobals();
  _resetCache();
});

const chercher = async (q, repondre) => {
  vi.stubGlobal("fetch", vi.fn(async (url) => repondre(new URL(url))));
  let corps;
  await handler({ query: { q } }, { status: () => ({ json: (c) => { corps = c; } }) });
  return corps.map((r) => r.symbol);
};
const NOMS = { AIR: "AAR Corp.", "AI.PA": "L'Air Liquide S.A.", DAL: "Delta Air Lines, Inc.", "VU.PA": "Vusion S.A." };
const quotes = (...symboles) => Response.json({ quotes: symboles.map((symbol) => ({ symbol, longname: NOMS[symbol], quoteType: "EQUITY" })) });

it("interroge aussi la source réglée sur la France : sans elle, « air » ne donne que des américaines", async () => {
  expect(await chercher("air", (u) => (u.searchParams.get("region") === "FR" ? quotes("AIR", "AI.PA") : quotes("AIR", "DAL")))).toEqual(["AI.PA", "AIR", "DAL"]);
});

it("un des deux réglages en panne ne coupe pas la recherche", async () => {
  expect(await chercher("vusion", (u) => (u.searchParams.get("region") === "FR" ? new Response("", { status: 404 }) : quotes("VU.PA")))).toEqual(["VU.PA"]);
});

it("les deux en panne : une erreur, pas une liste vide", async () => {
  await expect(chercher("zzz", () => new Response("", { status: 404 }))).rejects.toThrow();
});
