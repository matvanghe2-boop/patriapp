import { describe, it, expect } from "vitest";
import {
  tauxPosition,
  valeurPosition,
  coutPosition,
  devisesDuPortefeuille,
  positionsSansTaux,
  applyOperationsToBourse,
  accorderDevises,
  prixEnDevise,
  eur,
} from "./finance";
import { parseDevises } from "../../api/_lib/routes/fx.js";

const euro = { ticker: "CW8.PA", quantity: 10, pru: 400, current_price: 460, currency: "EUR" };
const dollar = { ticker: "AAPL", quantity: 10, pru: 150, current_price: 200, currency: "USD", fxRate: 0.9 };
const dollarSansTaux = { ticker: "MSFT", quantity: 5, pru: 300, current_price: 400, currency: "USD" };

describe("tauxPosition", () => {
  it("vaut 1 pour l'euro", () => {
    expect(tauxPosition(euro)).toBe(1);
    expect(tauxPosition({ quantity: 1, current_price: 10 })).toBe(1);
  });

  it("utilise fxRate pour une devise étrangère", () => {
    expect(tauxPosition(dollar)).toBe(0.9);
  });

  it("retombe sur 1 quand le taux est absent ou aberrant", () => {
    // Comportement historique conservé volontairement : mieux vaut un total
    // approximatif accompagné d'un avertissement qu'une position à zéro.
    expect(tauxPosition(dollarSansTaux)).toBe(1);
    expect(tauxPosition({ ...dollar, fxRate: 0 })).toBe(1);
    expect(tauxPosition({ ...dollar, fxRate: -2 })).toBe(1);
    expect(tauxPosition({ ...dollar, fxRate: NaN })).toBe(1);
  });
});

describe("valeurPosition / coutPosition", () => {
  it("n'altère pas une position en euros", () => {
    expect(valeurPosition(euro)).toBe(4600);
    expect(coutPosition(euro)).toBe(4000);
  });

  it("convertit une position en devise", () => {
    // 10 × 200 USD × 0,9 € = 1 800 €, et non 2 000 € comme avant.
    expect(valeurPosition(dollar)).toBe(1800);
    expect(coutPosition(dollar)).toBe(1350);
  });

  it("rend 0 sur une position vide plutôt que NaN", () => {
    expect(valeurPosition({})).toBe(0);
    expect(coutPosition(null)).toBe(0);
  });
});

describe("devisesDuPortefeuille", () => {
  it("liste les devises étrangères sans doublon et sans l'euro", () => {
    expect(devisesDuPortefeuille([euro, dollar, dollarSansTaux, { currency: "GBP" }]))
      .toEqual(["USD", "GBP"]);
  });

  it("rend un tableau vide sur un portefeuille en euros", () => {
    expect(devisesDuPortefeuille([euro])).toEqual([]);
  });
});

describe("positionsSansTaux", () => {
  it("ne retient que les positions étrangères sans taux exploitable", () => {
    const out = positionsSansTaux([euro, dollar, dollarSansTaux]);
    expect(out.map((p) => p.ticker)).toEqual(["MSFT"]);
  });
});

describe("parseDevises (endpoint /api/fx)", () => {
  it("normalise, déduplique et écarte l'euro", () => {
    expect(parseDevises("usd, USD ,gbp,EUR")).toEqual(["USD", "GBP"]);
  });

  it("rejette ce qui n'est pas un code ISO à trois lettres", () => {
    expect(parseDevises("US,DOLLAR,U$D,123")).toEqual([]);
  });

  it("borne le nombre de devises demandées", () => {
    const beaucoup = Array.from({ length: 30 }, (_, i) => `A${String.fromCharCode(65 + (i % 26))}X`).join(",");
    expect(parseDevises(beaucoup).length).toBeLessThanOrEqual(12);
  });

  it("tolère une entrée absente", () => {
    expect(parseDevises(undefined)).toEqual([]);
  });
});

/**
 * Le journal est en euros, la ligne dans sa devise. Un achat de 90 € d'un titre
 * à 100 USD (0,90 € le dollar) était rangé avec un PRU de 90 USD, puis reconverti
 * à 81 € : la ligne affichait un gain qui n'existait pas.
 */
describe("ordres en euros sur une ligne en devise", () => {
  const NVDA = { id: "n", ticker: "NVDA", name: "Nvidia", currency: "USD", fxRate: 0.9, quantity: 10, pru: 100, current_price: 100 };
  const depart = (taux = 0.9) => applyOperationsToBourse({ positions: [{ ...NVDA, fxRate: taux }], operations: [], cash_pocket: 5000 }, []);
  const achat = { id: "a", date: "2026-02-01", type: "ACHAT", asset: "NVDA", quantity: 10, price: 90, fees: 0 };

  it("convertit le prix payé en dollars pour le PRU, et débite le cash en euros", () => {
    const b = applyOperationsToBourse(depart(), [achat]);
    expect(b.positions[0].pru).toBeCloseTo(100, 6);
    expect(b.cash_pocket).toBe(5000 - 900);
    expect(coutPosition(b.positions[0])).toBeCloseTo(1800, 6);
  });

  it("garde le PRU quand le dollar bouge ensuite", () => {
    const b = applyOperationsToBourse(depart(), [achat]);
    const plusTard = { ...b, positions: b.positions.map((p) => ({ ...p, fxRate: 0.5 })) };
    expect(applyOperationsToBourse(plusTard, plusTard.operations).positions[0].pru).toBeCloseTo(100, 6);
  });

  it("réalise une plus-value en euros, effet de change compris", () => {
    const b = applyOperationsToBourse(depart(), [achat]);
    // Vingt titres revenus à 90 € pièce, tous revendus 99 €.
    const vente = { id: "v", date: "2026-05-01", type: "VENTE", asset: "NVDA", quantity: 20, price: 99, fees: 0 };
    const apres = applyOperationsToBourse(b, [vente, ...b.operations]);
    expect(apres.operations[0].plusValueRealisee).toBeCloseTo(180, 6);
  });

  it("remet en dollars le PRU d'une ligne dont la devise n'était pas encore connue", () => {
    const vide = applyOperationsToBourse({ positions: [], operations: [], cash_pocket: 5000 }, []);
    const neuve = applyOperationsToBourse(vide, [achat]);
    expect(neuve.positions[0].pru).toBe(90);
    const cotee = { ...neuve, positions: neuve.positions.map((p) => ({ ...p, currency: "USD", fxRate: 0.9, current_price: 100 })) };
    const juste = accorderDevises(cotee);
    expect(juste.positions[0].pru).toBeCloseTo(100, 6);
    expect(accorderDevises(juste)).toBe(juste);
  });

  it("ne touche pas à un portefeuille en euros", () => {
    const b = applyOperationsToBourse({ positions: [euro], operations: [], cash_pocket: 0 }, [{ ...achat, asset: "CW8.PA" }]);
    expect(accorderDevises(b)).toBe(b);
    expect(b.operations[0]).not.toHaveProperty("fxRate");
  });
});

describe("prixEnDevise", () => {
  it("écrit chaque prix dans sa devise", () => {
    expect(prixEnDevise(150, "USD")).toMatch(/^150,00\sUSD$/);
    expect(prixEnDevise(150)).toMatch(/^150,00\s€$/);
    expect(prixEnDevise(undefined, "USD")).toBe("—");
  });
});

describe("eur", () => {
  it("n'écrit jamais un zéro négatif", () => {
    expect(eur(-0.001, 2)).toMatch(/^0,00\s€$/);
    expect(eur(-0, 2)).toMatch(/^0,00\s€$/);
    expect(eur(-0.4)).toMatch(/^0\s€$/);
    expect(eur(-0.6)).toMatch(/^-1\s€$/);
    expect(eur(-0.01, 2)).toMatch(/^-0,01\s€$/);
    expect(eur(null)).toMatch(/^0\s€$/);
  });
});
