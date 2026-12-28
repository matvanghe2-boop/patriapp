import { describe, expect, it } from "vitest";
import { estIncomplet, handler, rassemblerSignaux } from "./_lib/routes/signaux.js";

const sources = {
  identite: async () => ({ isin: "FR0000000001", nom: "EXEMPLE" }),
  dirigeants: async () => ({ achats: { nombre: 1, montant: 10 } }),
  positions: async () => ({ totalPct: 0, positions: [] }),
  presse: async () => [{ titre: "t" }],
};

describe("signaux", () => {
  it("nomme la source en panne et garde les autres", async () => {
    const s = await rassemblerSignaux("EX.PA", "Exemple", {
      ...sources,
      dirigeants: async () => { throw new Error("HTTP 503"); },
      presse: async () => { throw Object.assign(new Error("https://interne/secret"), { name: "TimeoutError" }); },
    });
    expect(s.dirigeants).toEqual({ etat: "panne", raison: "HTTP 503" });
    expect(s.presse).toEqual({ etat: "panne", raison: "délai dépassé" });
    expect(s.ventesADecouvert).toEqual({ etat: "ok", totalPct: 0, positions: [] });
  });

  it("dit « hors périmètre » pour une société que l'AMF ne suit pas", async () => {
    const s = await rassemblerSignaux("SAP.DE", "SAP", { ...sources, identite: async () => null });
    expect(s.dirigeants).toEqual({ etat: "horsPerimetre" });
    expect(s.ventesADecouvert).toEqual({ etat: "horsPerimetre" });
    expect(s.presse.etat).toBe("ok");
  });

  it("distingue une société introuvable d'un registre en panne", async () => {
    const s = await rassemblerSignaux("EX.PA", "Exemple", { ...sources, identite: async () => { throw new Error("n'importe quoi"); } });
    expect(s.dirigeants).toEqual({ etat: "panne", raison: "réponse illisible" });
  });

  it("refuse un symbole invalide avant tout appel", async () => {
    await expect(handler({ query: { symbol: "../x" } }, {})).rejects.toMatchObject({ statusCode: 400 });
  });
});

it("une réponse incomplète ne reste pas six heures en cache : la prochaine ouverture relit ce qui manque", () => {
  const ok = { dirigeants: { etat: "ok", illisibles: 0 }, ventesADecouvert: { etat: "ok" }, presse: { etat: "ok" } };
  expect(estIncomplet(ok)).toBe(false);
  expect(estIncomplet({ ...ok, dirigeants: { etat: "horsPerimetre" } })).toBe(false);
  expect(estIncomplet({ ...ok, dirigeants: { etat: "ok", illisibles: 2 } })).toBe(true);
  expect(estIncomplet({ ...ok, presse: { etat: "panne", raison: "HTTP 503" } })).toBe(true);
});
