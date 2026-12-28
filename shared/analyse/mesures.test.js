import { describe, expect, it } from "vitest";
import { CLES_CRITERES } from "./catalogue.js";
import {
  altman, beneish, betaHebdo, croissanceAnnuelle, croissanceImplicite, mesurer, mesuresDeComptes, mesuresDeCours, perteMaximale, preparerSerie, tauxDesComptes,
} from "./mesures.js";

const exercice = (an, k = 1, plus = {}) => ({
  exercice: `${an}-12-31`, TotalRevenue: 1000 * k, GrossProfit: 400 * k, EBIT: 150 * k, EBITDA: 200 * k, NetIncome: 100 * k, OperatingCashFlow: 130 * k,
  FreeCashFlow: 80 * k, TotalAssets: 2000, StockholdersEquity: 800, TotalDebt: 500, CashAndCashEquivalents: 100, InvestedCapital: 1300, TaxRateForCalcs: 0.25,
  InterestExpense: 15, RetainedEarnings: 600, TotalLiabilitiesNetMinorityInterest: 1200, CurrentAssets: 700, CurrentLiabilities: 400, LongTermDebt: 400,
  AccountsReceivable: 150 * k, NetPPE: 500, ReconciledDepreciation: 50, SellingGeneralAndAdministration: 200 * k, OrdinarySharesNumber: 100, DilutedEPS: k,
  CashDividendsPaid: -40 * k, coursCloture: 15 * k, ...plus,
});
const fiche = (plus = {}) => ({
  devise: "EUR", deviseComptes: "EUR", cours: 20, capitalisation: 2000, rendementPct: 2,
  historique: [exercice(2022), exercice(2023, 1.1), exercice(2024, 1.21), exercice(2025, 1.331)],
  consensus: { anneeEnCours: { bpaEstime: 1.4, bpaIlYA90Jours: 1.25, numAnalystes: 5 }, anneeSuivante: { bpaEstime: 1.6, numAnalystes: 5 } },
  ...plus,
});
const jours = (n, prix, depart = "2023-01-02") => {
  const serie = [];
  for (let d = new Date(`${depart}T00:00:00Z`); serie.length < n; d.setUTCDate(d.getUTCDate() + 1)) {
    if (d.getUTCDay() % 6) serie.push({ date: d.toISOString().slice(0, 10), close: prix(serie.length) });
  }
  return serie;
};

describe("mesures tirées des comptes", () => {
  it("calcule chaque critère à la main près", () => {
    const m = mesuresDeComptes(fiche());
    expect(m.roicPct).toBeCloseTo((150 * 1.331 * 0.75 * 100) / 1300, 6);
    expect(m.margeOperationnellePct).toBeCloseTo(15, 6);
    expect(m.detteNetteSurEbitda).toBeCloseTo(400 / (200 * 1.331), 6);
    expect(m.croissanceCaPct).toBeCloseTo(10, 1);
    expect(m.rendementBeneficePct).toBeCloseTo((1.6 / 20) * 100, 6);
    expect(m.revisionBpaPct).toBeCloseTo(12, 6);
    expect(m.evEbitda).toBeCloseTo(2400 / (200 * 1.331), 6);
    expect(m.perVsPassePct).toBeCloseTo((20 / 1.331 / 15 - 1) * 100, 6);
    expect(m.payoutPct).toBeCloseTo(40, 6);
    expect(m.piotroski).toBeGreaterThan(0);
  });

  it("rend null, jamais un nombre trompeur, quand un ratio perd son sens", () => {
    const perte = exercice(2025, 1, { NetIncome: -50, EBITDA: -10, StockholdersEquity: -5, DilutedEPS: -0.5, FreeCashFlow: -900 });
    const m = mesuresDeComptes(fiche({ historique: [exercice(2023), exercice(2024), perte] }));
    for (const cle of ["roePct", "detteNetteSurEbitda", "evEbitda", "prixActifNet", "perVsPassePct", "croissanceBpaPct", "payoutPct", "croissanceImplicitePct"]) {
      expect(m[cle], cle).toBeNull();
    }
  });

  it("ne rend que des clés du catalogue, et toutes, même sans aucune donnée", () => {
    const vide = mesurer({ fiche: null });
    expect(Object.keys(vide).sort()).toEqual([...CLES_CRITERES].sort());
    expect(Object.values(vide).every((v) => v === null)).toBe(true);
  });

  it("ignore une prévision portée par un seul analyste", () => {
    const seul = { anneeEnCours: { bpaEstime: 1.4, bpaIlYA90Jours: 1, numAnalystes: 1 }, anneeSuivante: { bpaEstime: 1.6, numAnalystes: 1 } };
    expect(mesuresDeComptes(fiche({ consensus: seul }))).toMatchObject({ rendementBeneficePct: null, croissanceAttenduePct: null, revisionBpaPct: null });
  });
});

describe("devises", () => {
  it("convertit les comptes, et tient compte des pence de Londres", () => {
    const londres = fiche({ devise: "GBp", deviseComptes: "USD", cours: 2000 });
    const taux = tauxDesComptes(londres, (de, vers) => (de === "USD" && vers === "GBP" ? 0.8 : null));
    expect(taux).toBe(0.8);
    const m = mesuresDeComptes(londres, { taux });
    // 1,60 $ par action, soit 1,28 £, pour un cours de 20 £.
    expect(m.rendementBeneficePct).toBeCloseTo(6.4, 6);
    expect(m.prixActifNet).toBeCloseTo(2000 / (800 * 0.8), 6);
  });

  it("n'évalue pas le prix sans le taux nécessaire", () => {
    const m = mesurer({ fiche: fiche({ devise: "EUR", deviseComptes: "USD" }) });
    expect(m).toMatchObject({ rendementFcfPct: null, evEbitda: null, prixActifNet: null, croissanceImplicitePct: null });
    expect(m.roicPct).not.toBeNull();
  });
});

describe("mesures tirées des cours", () => {
  it("écarte le dernier mois de l'élan", () => {
    // Stable à 100, puis un saut à 200 dans les dix dernières séances.
    const m = mesuresDeCours(jours(600, (i) => (i > 589 ? 200 : 100)));
    expect(m.momentumPct).toBeCloseTo(0, 6);
    expect(m.positionAnnuellePct).toBe(100);
  });

  it("se tait sur un historique trop court", () => {
    expect(mesuresDeCours(jours(120, (i) => 100 + i))).toEqual({
      momentumPct: null, ecartMoyenne200Pct: null, positionAnnuellePct: null, volatilitePct: null, perteMaxPct: null, beta: null,
    });
  });

  it("mesure la pire chute entre un sommet et le creux suivant", () => {
    expect(perteMaximale([50, 100, 80, 40, 120, 90])).toBeCloseTo(60, 6);
  });

  it("retrouve un bêta connu", () => {
    const indice = jours(520, (i) => 100 * Math.exp(0.02 * Math.sin(i / 3)));
    const titre = indice.map((p, i) => ({ ...p, close: 50 * Math.exp(0.04 * Math.sin(i / 3)) }));
    expect(betaHebdo(preparerSerie(titre), preparerSerie(indice))).toBeCloseTo(2, 1);
  });
});

describe("modèles", () => {
  it("altman : valeur calculée à la main", () => {
    expect(altman(exercice(2025))).toBeCloseTo((6.56 * 300) / 2000 + (3.26 * 600) / 2000 + (6.72 * 150) / 2000 + (1.05 * 800) / 1200, 6);
    expect(altman({ ...exercice(2025), RetainedEarnings: null })).toBeNull();
  });

  it("beneish : deux exercices identiques donnent le score de référence", () => {
    const e = exercice(2025);
    // Tous les rapports valent 1 : −4,84 + 2,48 + 4,679 × (100 − 130) / 2000.
    expect(beneish(e, e)).toBeCloseTo(-4.84 + 0.92 + 0.528 + 0.404 + 0.892 + 0.115 - 0.172 - 0.327 + 4.679 * -0.015, 6);
    expect(beneish(e, { ...e, AccountsReceivable: 75 })).toBeGreaterThan(beneish(e, e));
    expect(beneish(e, undefined)).toBeNull();
  });

  it("croissance implicite : retrouve la croissance qui a servi à fixer le prix", () => {
    let flux = 100;
    let prix = 0;
    for (let an = 1; an <= 10; an++) prix += (flux *= 1.07) / 1.085 ** an;
    prix += (flux * 1.02) / 0.065 / 1.085 ** 10;
    expect(croissanceImplicite(prix, 100)).toBeCloseTo(7, 4);
    expect(croissanceImplicite(prix, -5)).toBeNull();
    expect(croissanceImplicite(1e9, 1)).toBeNull();
  });

  it("croissance annuelle : refuse une borne négative et moins de deux exercices", () => {
    const h = [{ exercice: "2022-12-31", v: 100 }, { exercice: "2025-12-31", v: 133.1 }];
    expect(croissanceAnnuelle(h, (e) => e.v)).toBeCloseTo(10, 1);
    expect(croissanceAnnuelle([{ exercice: "2022-12-31", v: -1 }, h[1]], (e) => e.v)).toBeNull();
    expect(croissanceAnnuelle(h.slice(1), (e) => e.v)).toBeNull();
  });
});
