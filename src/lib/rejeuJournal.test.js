import { describe, it, expect } from "vitest";
import { applyOperationsToBourse, operationCashDelta, valeurPosition, ventesDecouvertes, ventesSansTitres } from "./finance";
import { resultatsParLigne } from "./resultatLignes";
import { reconstituer } from "./rattrapage";

/**
 * Le journal décide de tout, y compris des plus-values déjà réalisées et de
 * l'existence des lignes.
 *
 * Deux défauts prouvés pendant l'audit du 2026-12-22 : la plus-value d'une
 * vente restait figée à la saisie même quand on corrigeait l'achat d'avant, et
 * supprimer le seul achat d'une ligne rendait l'argent en gardant les titres.
 */

const VIDE = applyOperationsToBourse({ positions: [], operations: [], cash_pocket: 10000 }, []);
const op = (type, id, date, quantity, price, fees = 0, asset = "AI.PA") => ({ id, type, date, asset, quantity, price, fees });
/** Rejoue une liste écrite dans l'ordre chronologique (le stockage est à l'envers). */
const jouer = (bourse, ops) => applyOperationsToBourse(bourse, [...ops].reverse());
const gain = (bourse, id) => bourse.operations.find((o) => o.id === id).plusValueRealisee;
const patrimoine = (b) => b.cash_pocket + b.positions.reduce((s, p) => s + valeurPosition(p), 0);

describe("plus-value réalisée rejouée avec le journal", () => {
  const ACHAT = op("ACHAT", "a", "2026-01-10", 10, 100);
  const VENTE = op("VENTE", "v", "2026-03-10", 10, 110);

  it("suit la correction d'un achat antérieur", () => {
    const avant = jouer(VIDE, [ACHAT, VENTE]);
    expect(gain(avant, "v")).toBeCloseTo(100, 6);
    const apres = jouer(avant, [{ ...ACHAT, price: 50 }, avant.operations[0]]);
    expect(gain(apres, "v")).toBeCloseTo(600, 6);
  });

  it("suit la suppression d'un achat antérieur et l'ajout d'un ordre plus ancien", () => {
    const cher = op("ACHAT", "b", "2026-02-10", 10, 200);
    const deux = jouer(VIDE, [ACHAT, cher, VENTE]);
    expect(gain(deux, "v")).toBeCloseTo((110 - 150) * 10, 6);
    const sansCher = applyOperationsToBourse(deux, deux.operations.filter((o) => o.id !== "b"));
    expect(gain(sansCher, "v")).toBeCloseTo(100, 6);
    const ancien = applyOperationsToBourse(sansCher, [op("ACHAT", "c", "2025-12-01", 10, 60), ...sansCher.operations]);
    expect(gain(ancien, "v")).toBeCloseTo((110 - 80) * 10, 6);
  });

  it("calcule une vente antidatée sur le PRU de sa date, pas sur celui du jour", () => {
    const deux = jouer(VIDE, [ACHAT, op("ACHAT", "b", "2026-06-10", 10, 200)]);
    const apres = applyOperationsToBourse(deux, [op("VENTE", "v", "2026-03-10", 5, 110), ...deux.operations]);
    expect(gain(apres, "v")).toBeCloseTo(50, 6);
  });

  it("ne touche pas aux ventes figées par la ligne de base", () => {
    const figee = { ...VENTE, plusValueRealisee: 42 };
    const b = applyOperationsToBourse({ positions: [], operations: [figee], cash_pocket: 0 }, [ACHAT, figee]);
    expect(gain(b, "v")).toBe(42);
  });

  it("garde le même objet quand rien ne change", () => {
    const b = jouer(VIDE, [ACHAT, VENTE]);
    const encore = applyOperationsToBourse(b, b.operations);
    encore.operations.forEach((o, i) => expect(o).toBe(b.operations[i]));
  });
});

describe("lignes nées du journal", () => {
  const ACHAT = op("ACHAT", "a", "2026-01-10", 10, 100, 5);

  it("disparaissent avec leur seul achat, sans compter le patrimoine deux fois", () => {
    const avec = applyOperationsToBourse(VIDE, [ACHAT]);
    const sans = applyOperationsToBourse(avec, []);
    expect(sans.positions).toEqual([]);
    expect(patrimoine(sans)).toBeCloseTo(10000, 6);
  });

  it("reviennent avec leur nom et leur cours quand on annule", () => {
    const avec = applyOperationsToBourse(VIDE, [ACHAT]);
    const riche = { ...avec, positions: avec.positions.map((p) => ({ ...p, name: "Air Liquide", current_price: 175, annual_dividend: 3 })) };
    const sans = applyOperationsToBourse(riche, []);
    const rendu = applyOperationsToBourse(sans, [ACHAT], { modeles: riche.positions });
    expect(rendu.positions).toEqual(riche.positions);
  });

  it("n'emportent pas une ligne saisie à la main que le socle ignore", () => {
    // État d'une ancienne version : la ligne existe, ni le socle ni le journal ne l'expliquent.
    const manuelle = { id: "m", ticker: "MC.PA", name: "LVMH", quantity: 4, pru: 600, current_price: 700 };
    const ancien = { ...VIDE, positions: [manuelle] };
    const apres = applyOperationsToBourse(ancien, [ACHAT]);
    expect(apres.positions.find((p) => p.ticker === "MC.PA")).toMatchObject(manuelle);
    const vendue = applyOperationsToBourse(apres, [op("VENTE", "x", "2026-05-01", 1, 700, 0, "MC.PA"), ACHAT]);
    expect(vendue.positions.find((p) => p.ticker === "MC.PA").quantity).toBe(3);
    expect(gain(vendue, "x")).toBeCloseTo(100, 6);
  });

  it("ne valorisent pas les jours d'avant leur achat", () => {
    const bourse = applyOperationsToBourse(VIDE, [op("ACHAT", "a", "2026-06-10", 10, 100)]);
    const [veille, jour] = reconstituer({
      bourse,
      dates: ["2026-06-09", "2026-06-10"],
      clotures: { "AI.PA": { "2026-06-09": 100, "2026-06-10": 100 } },
    });
    expect(veille.valeur).toBe(10000);
    expect(jour.valeur).toBe(10000);
  });
});

describe("ventesSansTitres", () => {
  const ACHAT = op("ACHAT", "a", "2026-01-10", 10, 100);
  const VENTE = op("VENTE", "v", "2026-03-10", 10, 110);

  it("désigne la vente qu'une suppression laisserait sans titres", () => {
    const b = jouer(VIDE, [ACHAT, VENTE]);
    expect(ventesSansTitres(b)).toEqual([]);
    expect(ventesSansTitres(b, b.operations.filter((o) => o.id !== "a")).map((o) => o.id)).toEqual(["v"]);
  });

  it("ne tient pas compte des titres achetés plus tard", () => {
    const b = jouer(VIDE, [op("ACHAT", "a", "2026-05-10", 10, 100)]);
    expect(ventesSansTitres(b, [VENTE, ...b.operations]).map((o) => o.id)).toEqual(["v"]);
  });

  it("tolère les poussières d'arrondi des fractions de titre", () => {
    const b = jouer(VIDE, [op("ACHAT", "a", "2026-01-10", 0.1, 100), op("ACHAT", "b", "2026-01-11", 0.2, 100)]);
    expect(ventesSansTitres(b, [op("VENTE", "v", "2026-03-10", 0.3, 110), ...b.operations])).toEqual([]);
  });
});

/** Générateur déterministe : un échec se rejoue à l'identique. */
function hasard(graine) {
  let s = graine;
  return () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
}

describe("conservation de l'argent, sur des journaux tirés au hasard", () => {
  it("réalisé + latent = valeur des titres + argent rentré − argent sorti", () => {
    for (let graine = 1; graine <= 60; graine++) {
      const r = hasard(graine);
      const detenu = { "AI.PA": 0, "MC.PA": 0 };
      const ops = [];
      for (let i = 0; i < 25; i++) {
        const asset = r() < 0.5 ? "AI.PA" : "MC.PA";
        const date = `2026-${String(1 + Math.floor(i / 3)).padStart(2, "0")}-${String(1 + (i % 3) * 5).padStart(2, "0")}`;
        const tirage = r();
        if (tirage < 0.1 && detenu[asset] > 0) {
          ops.push({ id: `${i}`, type: "SPLIT", date, asset, ratio: 2 });
          detenu[asset] *= 2;
        } else if (tirage < 0.5 && detenu[asset] > 1) {
          const q = Math.ceil(detenu[asset] * r());
          ops.push(op("VENTE", `${i}`, date, q, 20 + r() * 200, r() * 5, asset));
          detenu[asset] -= q;
        } else {
          const q = 1 + Math.floor(r() * 20);
          ops.push(op("ACHAT", `${i}`, date, q, 20 + r() * 200, r() * 5, asset));
          detenu[asset] += q;
        }
      }
      let b = jouer(VIDE, ops);
      // Une suppression au milieu du journal : l'égalité doit tenir encore.
      const retrait = b.operations.filter((o) => o.id !== "3");
      if (ventesSansTitres(b, retrait).length === 0) b = applyOperationsToBourse(b, retrait);
      b = { ...b, positions: b.positions.map((p) => ({ ...p, current_price: 77 })) };

      const net = resultatsParLigne(b.operations, b.positions).reduce((s, l) => s + l.netResult, 0);
      const valeur = b.positions.reduce((s, p) => s + valeurPosition(p), 0);
      const argent = b.operations.reduce((s, o) => s + operationCashDelta(o), 0);
      expect(net).toBeCloseTo(valeur + argent, 4);
    }
  });

  it("tient encore quand les ordres sont saisis dans le désordre des dates", () => {
    let refuses = 0;
    for (let graine = 1; graine <= 60; graine++) {
      const r = hasard(graine);
      let b = VIDE;
      for (let i = 0; i < 25; i++) {
        const asset = r() < 0.5 ? "AI.PA" : "MC.PA";
        const date = `2026-${String(1 + Math.floor(r() * 9)).padStart(2, "0")}-${String(1 + Math.floor(r() * 28)).padStart(2, "0")}`;
        const tirage = r();
        const ordre =
          tirage < 0.15
            ? { id: `${i}`, type: "SPLIT", date, asset, ratio: r() < 0.5 ? 2 : 0.5 }
            : op(tirage < 0.55 ? "VENTE" : "ACHAT", `${i}`, date, 1 + Math.floor(r() * 20), 20 + r() * 200, r() * 5, asset);
        const suivantes = [ordre, ...b.operations];
        // Le même contrôle que l'écran avant d'enregistrer un ordre.
        if (ventesDecouvertes(b, suivantes).length > 0) refuses++;
        else b = applyOperationsToBourse(b, suivantes);
      }
      b = { ...b, positions: b.positions.map((p) => ({ ...p, current_price: 77 })) };
      expect(ventesSansTitres(b)).toEqual([]);
      const net = resultatsParLigne(b.operations, b.positions).reduce((s, l) => s + l.netResult, 0);
      const valeur = b.positions.reduce((s, p) => s + valeurPosition(p), 0);
      const argent = b.operations.reduce((s, o) => s + operationCashDelta(o), 0);
      expect(net).toBeCloseTo(valeur + argent, 4);
    }
    // Sans refus, le tirage ne prouverait rien.
    expect(refuses).toBeGreaterThan(50);
  });
});
