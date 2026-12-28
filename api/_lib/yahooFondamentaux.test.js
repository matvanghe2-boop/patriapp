import { describe, expect, it } from "vitest";
import { chiffreAffairesParExercice, completerExercice, extraireConsensus } from "./yahooFondamentaux.js";

describe("completerExercice, quand Yahoo ne remplit plus ses séries", () => {
  it("préfère le chiffre d'affaires publié aux ventes avant remises", () => {
    // Novo Nordisk 2025, en milliards de couronnes.
    const e = { OperatingRevenue: 729.4, CostOfRevenue: 58, GrossProfit: 251.1 };
    expect(completerExercice(e, 309.1).TotalRevenue).toBe(309.1);
    expect(completerExercice(e).TotalRevenue).toBeCloseTo(309.1);
    expect(completerExercice({ OperatingRevenue: 68.8 }).TotalRevenue).toBe(68.8);
  });

  it("recalcule l'EBITDA et le bénéfice par action, et signale ce dernier", () => {
    const e = completerExercice({ EBIT: 133, ReconciledDepreciation: 12, NormalizedEBITDA: 150, NetIncome: 112, OrdinarySharesNumber: 16 });
    expect(e.EBITDA).toBe(145);
    expect(e.DilutedEPS).toBe(7);
    expect(e.bpaRecalcule).toBe(true);
  });

  it("laisse intactes les séries d'origine si elles reviennent", () => {
    const e = completerExercice({ TotalRevenue: 10, EBITDA: 3, DilutedEPS: 1.5, OperatingRevenue: 99, EBIT: 9, ReconciledDepreciation: 9, NetIncome: 9, OrdinarySharesNumber: 1 }, 88);
    expect(e).toMatchObject({ TotalRevenue: 10, EBITDA: 3, DilutedEPS: 1.5 });
    expect(e.bpaRecalcule).toBeUndefined();
  });

  it("n'invente rien quand tout manque", () => {
    const e = completerExercice({ exercice: "2025-12-31", NetIncome: 5 });
    expect(e.TotalRevenue).toBeUndefined();
    expect(e.EBITDA).toBeUndefined();
    expect(e.DilutedEPS).toBeUndefined();
  });
});

it("lit le chiffre d'affaires par date d'exercice", () => {
  const module = { incomeStatementHistory: [{ endDate: { fmt: "2025-12-31" }, totalRevenue: { raw: 80.8 } }, { endDate: { fmt: "2024-12-31" }, totalRevenue: {} }] };
  expect(chiffreAffairesParExercice(module)).toEqual({ "2025-12-31": 80.8 });
  expect(chiffreAffairesParExercice(undefined)).toEqual({});
});

it("garde l'estimation d'il y a 90 jours à côté de celle du jour", () => {
  const { anneeEnCours } = extraireConsensus({ trend: [{ period: "0y", earningsEstimate: { avg: { raw: 9 }, numberOfAnalysts: { raw: 12 } }, epsTrend: { "90daysAgo": { raw: 10 } } }] });
  expect(anneeEnCours).toMatchObject({ bpaEstime: 9, bpaIlYA90Jours: 10 });
});
