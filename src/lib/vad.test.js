import { afterEach, describe, expect, it, vi } from "vitest";
import { chargerVad, coteAParis, debutsDeMois, serieQuotidienne, plusHaut } from "./vad";

const historique = {
  paliers: [["2021-12-28", 0, 0], ["2026-03-02", 0.6, 1], ["2026-12-20", 1.7, 2]],
};
const maintenant = Date.parse("2026-12-28T15:00:00Z");

describe("série quotidienne", () => {
  it("donne un point par jour, avec le palier en vigueur et le nombre de fonds", () => {
    const s = serieQuotidienne(historique, 365, maintenant);
    expect(s).toHaveLength(366);
    expect(s[0]).toMatchObject({ date: "2025-12-28", pct: 0 });
    expect(s.at(-1)).toEqual({ date: "2026-12-28", pct: 1.7, fonds: 2 });
    expect(s.find((p) => p.date === "2026-03-01").pct).toBe(0);
    expect(s.find((p) => p.date === "2026-03-02").pct).toBe(0.6);
    expect(s.find((p) => p.date === "2026-12-19").pct).toBe(0.6);
  });

  it("trouve le plus haut, à sa première date", () => {
    expect(plusHaut(serieQuotidienne(historique, 365, maintenant))).toEqual({ date: "2026-12-20", pct: 1.7 });
  });
});

describe("dates sous la courbe", () => {
  const dates = (jours) => debutsDeMois(serieQuotidienne(historique, jours, maintenant).map((p) => p.date));

  it("des premiers du mois, à pas régulier, sans mois sauté", () => {
    expect(dates(365)).toEqual(Array.from({ length: 12 }, (_, i) => `2026-${String(i + 1).padStart(2, "0")}-01`));
    expect(dates(1095)).toEqual(["2024-01-01", "2024-05-01", "2024-09-01", "2025-01-01", "2025-05-01", "2025-09-01", "2026-01-01", "2026-05-01", "2026-09-01"]);
    expect(dates(1825)).toEqual(["2022-01-01", "2023-01-01", "2024-01-01", "2025-01-01", "2026-01-01"]);
  });
});

describe("chargement", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("ne demande rien pour un titre qui n'est pas coté à Paris", async () => {
    vi.stubGlobal("fetch", vi.fn());
    expect(coteAParis("VU.PA")).toBe(true);
    expect(coteAParis("SAP.DE")).toBe(false);
    expect(await chargerVad("SAP.DE")).toEqual({ etat: "horsPerimetre" });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("garde une bonne réponse, mais redemande après une panne", async () => {
    const reponses = [Response.json({ etat: "panne", raison: "HTTP 503" }), Response.json({ etat: "ok", totalPct: 0 })];
    vi.stubGlobal("fetch", vi.fn(async () => reponses.shift()));
    expect((await chargerVad("T1.PA")).etat).toBe("panne");
    expect((await chargerVad("T1.PA")).etat).toBe("ok");
    expect((await chargerVad("t1.pa")).etat).toBe("ok");
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("un réseau coupé est une panne, pas une absence de vendeur", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("réseau"); }));
    expect(await chargerVad("T2.PA")).toMatchObject({ etat: "panne" });
  });
});
