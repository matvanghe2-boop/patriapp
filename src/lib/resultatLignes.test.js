import { describe, it, expect } from "vitest";
import { anneesAvecResultat, apresImpot, resultatsDeLAnnee, resultatsParLigne, totalResultats } from "./resultatLignes";
import { applyOperationsToBourse, computeBuyOperation, computeSellOperation, tickersSansNom } from "./finance";

// Chaque montant attendu est calculé à la main, dans le commentaire du test.

const ligne = (rows, key) => rows.find((r) => r.key === key);

let n = 0;
const op = (type, asset, champs) => ({ id: `op-${++n}`, date: "2026-03-02", type, asset, fees: 0, ...champs });
const achat = (asset, quantity, price, fees = 0, date = "2026-01-05") =>
  op("ACHAT", asset, { quantity, price, fees, date, montantNet: quantity * price + fees });
const vente = (asset, quantity, price, pru, fees = 0, date = "2026-06-01") =>
  op("VENTE", asset, {
    quantity, price, fees, date,
    montantNet: quantity * price - fees,
    plusValueRealisee: (price - pru) * quantity - fees,
  });

describe("resultatsParLigne — frais", () => {
  it("ne compte les frais d'achat qu'une fois : ils sont déjà dans le PRU", () => {
    // 10 × 100 € + 5 € de frais → PRU 100,50 €. Cours inchangé : on a perdu 5 €.
    const ordre = achat("AI.PA", 10, 100, 5);
    const { newPru, newQuantity } = computeBuyOperation(null, ordre);
    const [r] = resultatsParLigne([ordre], [{ ticker: "AI.PA", quantity: newQuantity, pru: newPru, current_price: 100 }]);
    expect(r.netResult).toBeCloseTo(-5, 6);
    expect(r.feesTotal).toBe(5); // toujours affichés, à titre d'information
  });

  it("ne compte les frais de vente qu'une fois : la plus-value réalisée en est déjà nette", () => {
    // Acheté 10 à 100 €, vendu 10 à 110 € avec 4 € de frais : 100 − 4 = 96 €.
    const o1 = achat("AI.PA", 10, 100);
    const o2 = op("VENTE", "AI.PA", {
      date: "2026-06-01", quantity: 10, price: 110, fees: 4,
      ...computeSellOperation({ quantity: 10, pru: 100 }, { quantity: 10, price: 110, fees: 4 }),
    });
    const [r] = resultatsParLigne([o1, o2], []);
    expect(r.netResult).toBeCloseTo(96, 6);
    expect(r.statut).toBe("cloturee");
  });
});

describe("resultatsParLigne — réalisé et latent", () => {
  it("additionne gains réalisés, pertes réalisées, latent et dividendes", () => {
    // PRU 100. Vente de 2 à 130 (+60), vente de 3 à 90 (−30), reste 5 à 120 (+100), dividende 12.
    const [r] = resultatsParLigne(
      [
        achat("MC.PA", 10, 100),
        vente("MC.PA", 2, 130, 100),
        vente("MC.PA", 3, 90, 100, 0, "2026-07-01"),
        op("DIVIDENDE", "MC.PA", { amount: 12, montantNet: 12 }),
      ],
      [{ ticker: "MC.PA", name: "LVMH", quantity: 5, pru: 100, current_price: 120 }]
    );
    expect(r.gainsRealises).toBeCloseTo(60, 6);
    expect(r.pertesRealisees).toBeCloseTo(-30, 6);
    expect(r.realizedPV).toBeCloseTo(30, 6);
    expect(r.latentPV).toBeCloseTo(100, 6);
    expect(r.dividendsTotal).toBe(12);
    expect(r.netResult).toBeCloseTo(142, 6);
    // Capital engagé : 5 titres encore détenus + 5 vendus, à 100 € → 1 000 €.
    expect(r.totalInvested).toBeCloseTo(1000, 6);
    expect(r.rendementPct).toBeCloseTo(14.2, 6);
  });

  it("montre une ligne saisie à la main, sans aucun ordre au journal", () => {
    const [r] = resultatsParLigne([], [{ ticker: "CW8.PA", quantity: 4, pru: 500, current_price: 550 }]);
    expect(r).toMatchObject({ key: "CW8.PA", statut: "en_position", nbOperations: 0, realizedPV: 0 });
    expect(r.netResult).toBeCloseTo(200, 6);
    expect(r.rendementPct).toBeCloseTo(10, 6);
  });

  it("rapporte le résultat à TOUT le capital engagé, pas aux seuls achats du journal", () => {
    // 10 titres saisis à la main puis 1 acheté via le journal, tous à 100 €, cours 110 €.
    // +110 € sur 1 100 € engagés = 10 %. Rapporté au seul achat du journal : 110 %.
    const [r] = resultatsParLigne(
      [achat("AI.PA", 1, 100)],
      [{ ticker: "AI.PA", quantity: 11, pru: 100, current_price: 110 }]
    );
    expect(r.rendementPct).toBeCloseTo(10, 6);
  });

  it("convertit le latent d'une ligne en devise étrangère", () => {
    // (120 − 100) $ × 10 × 0,90 € = 180 €, et non 200.
    const [r] = resultatsParLigne(
      [],
      [{ ticker: "AAPL", quantity: 10, pru: 100, current_price: 120, currency: "USD", fxRate: 0.9 }]
    );
    expect(r.latentPV).toBeCloseTo(180, 6);
  });

  it("réunit le nom et le ticker d'un même titre, sans compter le latent deux fois", () => {
    const rows = resultatsParLigne(
      [achat("MC.PA", 1, 100), op("DIVIDENDE", "lvmh", { amount: 5 })],
      [{ ticker: "MC.PA", name: "LVMH", quantity: 1, pru: 100, current_price: 110 }]
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].netResult).toBeCloseTo(15, 6);
  });

  it("ignore versements, retraits et ajustements, qui ne portent sur aucun titre", () => {
    const rows = resultatsParLigne(
      [op("VERSEMENT", null, { amount: 300 }), op("AJUSTEMENT", null, { amount: -3 })],
      []
    );
    expect(rows).toEqual([]);
  });

  it("n'affiche aucun pourcentage sans capital engagé", () => {
    const [r] = resultatsParLigne([op("DIVIDENDE", "ORA.PA", { amount: 8 })], []);
    expect(r.netResult).toBe(8);
    expect(r.rendementPct).toBeNull();
  });
});

describe("resultatsParLigne — bout en bout", () => {
  it("le résultat net d'un compte égale sa valeur moins l'argent versé", () => {
    // Le contrôle qui ne dépend d'aucune formule par ligne : 2 000 € versés, puis
    // des achats, une vente partielle et un dividende, frais compris. Ce que le
    // compte vaut en plus des 2 000 € est exactement la somme des lignes.
    let bourse = { positions: [], operations: [], cash_pocket: 0 };
    const passer = (o) => {
      bourse = applyOperationsToBourse(bourse, [o, ...bourse.operations]);
    };
    passer(op("VERSEMENT", null, { date: "2026-01-02", amount: 2000 }));
    passer(achat("AI.PA", 10, 100, 5, "2026-01-05"));
    passer(achat("MC.PA", 1, 600, 3, "2026-01-06"));
    const ai = bourse.positions.find((p) => p.ticker === "AI.PA");
    passer(op("VENTE", "AI.PA", {
      date: "2026-05-04", quantity: 4, price: 120, fees: 2,
      ...computeSellOperation(ai, { quantity: 4, price: 120, fees: 2 }),
    }));
    passer(op("DIVIDENDE", "AI.PA", { date: "2026-05-20", amount: 18 }));
    bourse.positions = bourse.positions.map((p) => ({ ...p, current_price: p.ticker === "AI.PA" ? 115 : 540 }));

    const rows = resultatsParLigne(bourse.operations, bourse.positions);
    const titres = bourse.positions.reduce((s, p) => s + p.quantity * p.current_price, 0);
    expect(totalResultats(rows).net).toBeCloseTo(bourse.cash_pocket + titres - 2000, 6);
    expect(ligne(rows, "MC.PA").netResult).toBeCloseTo(-63, 6); // 540 − 603
  });
});

describe("par année, après impôt, et nom des lignes soldées", () => {
  const OPS = [
    { id: "4", type: "DIVIDENDE", date: "2026-05-01", asset: "AI.PA", amount: 20 },
    { id: "3", type: "VENTE", date: "2026-02-01", asset: "ORA.PA", quantity: 10, price: 8, fees: 0, montantNet: 80, plusValueRealisee: -20 },
    { id: "2", type: "VENTE", date: "2025-06-01", asset: "AI.PA", quantity: 5, price: 130, fees: 0, montantNet: 650, plusValueRealisee: 150 },
    { id: "1", type: "ACHAT", date: "2025-01-01", asset: "AI.PA", quantity: 10, price: 100, fees: 0, montantNet: 1000 },
  ];
  const POS = [{ ticker: "AI.PA", name: "Air Liquide", quantity: 5, pru: 100, current_price: 110 }];
  const NOMS = { "ORA.PA": "Orange" };

  it("ne compte que ce qui a été encaissé dans l'année", () => {
    expect(anneesAvecResultat(OPS)).toEqual(["2026", "2025"]);
    const l2026 = resultatsDeLAnnee(OPS, POS, NOMS, "2026");
    expect(l2026.map((l) => [l.key, l.netResult, l.latentPV, l.statut])).toEqual([
      ["ORA.PA", -20, 0, "cloturee"],
      ["AI.PA", 20, 0, "en_position"],
    ]);
    expect(resultatsDeLAnnee(OPS, POS, NOMS, "2025").map((l) => [l.key, l.netResult])).toEqual([["AI.PA", 150]]);
  });

  it("rapporte l'année à l'argent engagé sur la ligne, pas aux seuls titres vendus", () => {
    // 100 titres à 100 €, un vendu à son prix, 200 € de dividendes : 2 %, pas 200 %.
    const ops = [achat("AI.PA", 100, 100), vente("AI.PA", 1, 100, 100), op("DIVIDENDE", "AI.PA", { amount: 200, montantNet: 200 })];
    const pos = [{ ticker: "AI.PA", name: "Air Liquide", quantity: 99, pru: 100, current_price: 100 }];
    const lignes = resultatsDeLAnnee(ops, pos, {}, "2026");
    expect(lignes[0].rendementPct).toBeCloseTo(2, 6);
    expect(totalResultats(lignes).rendementPct).toBeCloseTo(2, 6);
  });

  it("donne son nom à une ligne soldée", () => {
    expect(resultatsParLigne(OPS, POS, NOMS).find((l) => l.key === "ORA.PA").nom).toBe("Orange");
  });

  it("calcule l'impôt sur le total, et la colonne s'additionne", () => {
    const lignes = resultatsParLigne(OPS, POS, NOMS); // 150 + 50 + 20 − 20 = 200
    const pea = apresImpot(lignes, { enveloppe: "PEA", dureeAnnees: 6 });
    expect(pea.impot).toBeCloseTo(200 * 0.186, 6);
    expect(totalResultats(pea.lignes).net).toBeCloseTo(200 - 37.2, 6);
    // Compte-titres : les 20 € de dividendes reçus ne sont pas imposés deux fois.
    expect(apresImpot(lignes, { enveloppe: "CTO" }).impot).toBeCloseTo(180 * 0.314, 6);
  });

  it("n'impose rien quand le total est en perte", () => {
    const r = apresImpot(resultatsDeLAnnee(OPS, POS, NOMS, "2026"), { enveloppe: "CTO" });
    expect(r.impot).toBe(0);
    expect(r.regime).toBeNull();
  });

  it("le journal retient le nom d'une ligne au moment où elle est soldée", () => {
    const depart = { positions: [{ id: "p", ticker: "ORA.PA", name: "Orange", quantity: 10, pru: 10, current_price: 8 }], operations: [], cash_pocket: 0 };
    const apres = applyOperationsToBourse(depart, [{ id: "v", type: "VENTE", date: "2026-02-01", asset: "ORA.PA", quantity: 10, price: 8, fees: 0 }]);
    expect(apres.positions).toEqual([]);
    expect(apres.noms).toEqual({ "ORA.PA": "Orange" });
    expect(tickersSansNom(apres)).toEqual([]);
    expect(tickersSansNom({ ...apres, noms: undefined })).toEqual(["ORA.PA"]);
    // Plus de place dans la demande de cours : les noms attendront.
    expect(tickersSansNom({ ...apres, noms: undefined }, 0)).toEqual([]);
    expect(tickersSansNom({ ...apres, noms: undefined }, -3)).toEqual([]);
  });
});
