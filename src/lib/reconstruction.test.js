import { describe, it, expect } from "vitest";
import { apercuReconstruction, reconstruire } from "./reconstruction";
import { applyOperationsToBourse } from "./finance";

const op = (id, type, date, quantity, price, plus = {}) => ({
  id, type, date, asset: "AAA", quantity, price, fees: 0, montantNet: quantity * price, plusValueRealisee: null, ...plus,
});
/** Tout est figé dans le socle, comme après une retouche à la main. */
const figer = ({ operations, positions, cash_pocket }) => ({
  operations, positions, cash_pocket,
  ledgerBaseline: {
    at: "2026-06-01", operationIds: operations.map((o) => o.id), cashOpening: cash_pocket, investedOpening: 1000,
    lots: Object.fromEntries(positions.map((p) => [p.ticker, { quantity: p.quantity, pru: p.pru, totalBuyFees: 0 }])),
  },
});
const ligne = (quantity, pru) => ({ id: "p", ticker: "AAA", name: "Alpha", quantity, pru, current_price: 150 });

// 10 à 100, 10 à 200 (PRU 150), 5 vendus à 180 : +150, enregistrés à tort à −20.
const COHERENT = figer({
  operations: [op("v", "VENTE", "2026-03-01", 5, 180, { plusValueRealisee: -20 }), op("b", "ACHAT", "2026-02-01", 10, 200), op("a", "ACHAT", "2026-01-01", 10, 100)],
  positions: [ligne(15, 140)],
  cash_pocket: 500,
});

describe("reconstruire une ligne aux ordres figés", () => {
  it("corrige PRU et plus-value sans toucher aux titres ni au cash", () => {
    expect(apercuReconstruction(COHERENT)).toEqual([
      expect.objectContaining({ ticker: "AAA", nom: "Alpha", ordres: 3, possible: true, change: true, pruAvant: 140, pruApres: 150, realiseAvant: -20, realiseApres: 150 }),
    ]);
    const apres = reconstruire(COHERENT, ["AAA"]);
    expect(apres.positions[0]).toMatchObject({ quantity: 15, pru: 150 });
    expect(apres.cash_pocket).toBeCloseTo(500, 6);
    expect(apres.ledgerBaseline.operationIds).toEqual([]);
    // Et la ligne vit de nouveau : supprimer un achat la fait vraiment bouger.
    const sans = applyOperationsToBourse(apres, apres.operations.filter((o) => o.id !== "b"));
    expect(sans.positions[0]).toMatchObject({ quantity: 5, pru: 100 });
    expect(sans.cash_pocket).toBeCloseTo(2500, 6);
  });

  it("retrouve le prix de départ de titres achetés avant le journal", () => {
    // 10 titres d'avant le journal, puis 10 à 200 : PRU affiché 150, donc 100 au départ.
    const b = figer({ operations: [op("v", "VENTE", "2026-03-01", 5, 180), op("b", "ACHAT", "2026-02-01", 10, 200)], positions: [ligne(15, 150)], cash_pocket: 0 });
    const apres = reconstruire(b, ["AAA"]);
    expect(apres.ledgerBaseline.lots.AAA).toMatchObject({ quantity: 10, pru: 100, at: "2026-02-01" });
    expect(apres.positions[0]).toMatchObject({ quantity: 15, pru: 150 });
    expect(apres.operations.find((o) => o.id === "v").plusValueRealisee).toBeCloseTo(150, 6);
  });

  it("laisse telle quelle une ligne incohérente, avec la raison", () => {
    const tropDAchats = figer({ operations: [op("a", "ACHAT", "2026-01-01", 10, 100)], positions: [ligne(4, 100)], cash_pocket: 0 });
    expect(apercuReconstruction(tropDAchats)[0]).toMatchObject({ possible: false, raison: expect.stringMatching(/une vente manque/) });
    expect(reconstruire(tropDAchats, ["AAA"])).toBe(tropDAchats);
    // Soldée, et son achat n'est pas au journal : aucun PRU d'où repartir.
    const venteSeule = figer({ operations: [op("v", "VENTE", "2026-03-01", 5, 180)], positions: [], cash_pocket: 900 });
    expect(apercuReconstruction(venteSeule)[0]).toMatchObject({ possible: false, raison: expect.stringMatching(/prix d'achat manque/) });
    const devise = figer({ ...COHERENT, positions: [{ ...ligne(15, 140), currency: "USD", fxRate: 0.9 }] });
    expect(apercuReconstruction(devise)[0].possible).toBe(false);
  });

  it("ne propose rien quand rien n'est figé", () => {
    expect(apercuReconstruction({ operations: COHERENT.operations, positions: [], cash_pocket: 0 })).toEqual([]);
    expect(apercuReconstruction(reconstruire(COHERENT, ["AAA"]))).toEqual([]);
  });
});
