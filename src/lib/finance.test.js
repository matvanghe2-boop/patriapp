import { describe, it, expect } from "vitest";
import {
  projectCompound,
  monthlyPayment,
  weightedAverageRate,
  upsertByDate,
  rebaseTo100,
  seriesIndisponibles,
  variationDuJour,
  solveMonthlyForTarget,
  assuranceMensuelle,
  applyInflation,
  dividendYieldOnPrice,
  dividendYieldOnCost,
  computeBuyOperation,
  computeSellOperation,
  computeDividendSummary,
  generateOperationHash,
  sanitizeOperation,
  computeDailyReturns,
  computeTWR,
  computeXIRR,
  computeVolatility,
  computeMaxDrawdown,
  computeDrawdownSeries,
  computeBestWorst,
  computeAlphaBeta,
  computeRollingPerformance,
  computeFeeEfficiency,
  computeTSR,
  computeDiversificationScore,
  filterHistoryByRange,
  guessEnvelope,
  computePeaAge,
  computeSharpeRatio,
  MIN_DAYS_FOR_ANNUALIZATION,
} from "./finance";

// Ces calculs pilotent des décisions financières réelles (mensualité de crédit,
// PRU, plus-value imposable) : chaque formule est vérifiée contre une valeur
// calculée à la main, pas contre sa propre implémentation.

describe("projectCompound", () => {
  it("renvoie années 0..n incluses", () => {
    expect(projectCompound(1000, 5, 0, 3)).toHaveLength(4);
  });

  it("capitalise sans versement : 1000 à 5 % sur 2 ans = 1102,50", () => {
    const data = projectCompound(1000, 5, 0, 2);
    expect(data[2].total).toBeCloseTo(1102.5, 2);
    expect(data[2].versed).toBe(1000);
    expect(data[2].interets).toBeCloseTo(102.5, 2);
  });

  it("gère un taux nul sans division par zéro", () => {
    const data = projectCompound(1000, 0, 100, 2);
    expect(data[2].total).toBe(1000 + 2400);
    expect(data[2].interets).toBe(0);
  });

  it("ajoute les versements annualisés : 100 €/mois à 10 % sur 2 ans", () => {
    // P = 1200/an ; Vf = 0 + 1200 * ((1,1^2 - 1)/0,1) = 1200 * 2,1 = 2520
    const data = projectCompound(0, 10, 100, 2);
    expect(data[2].total).toBeCloseTo(2520, 6);
  });

  it("traite les entrées absentes comme des zéros", () => {
    const data = projectCompound(undefined, undefined, undefined, undefined);
    expect(data).toEqual([{ year: 0, total: 0, versed: 0, interets: 0 }]);
  });
});

describe("monthlyPayment", () => {
  it("calcule une mensualité de prêt classique (200 000 € à 3,5 % sur 20 ans)", () => {
    // Valeur de référence : 1159,92 €/mois
    expect(monthlyPayment(200000, 3.5, 20)).toBeCloseTo(1159.92, 1);
  });

  it("à taux nul, répartit le capital linéairement", () => {
    expect(monthlyPayment(12000, 0, 1)).toBe(1000);
  });

  it("renvoie 0 pour un capital nul ou négatif", () => {
    expect(monthlyPayment(0, 3, 20)).toBe(0);
    expect(monthlyPayment(-5000, 3, 20)).toBe(0);
  });

  it("la somme des mensualités dépasse le capital emprunté", () => {
    const m = monthlyPayment(100000, 4, 15);
    expect(m * 15 * 12).toBeGreaterThan(100000);
  });
});

describe("weightedAverageRate", () => {
  it("pondère par le capital, pas par le nombre de lignes", () => {
    const items = [
      { balance: 9000, rate: 0.01 },
      { balance: 1000, rate: 0.05 },
    ];
    // (9000*0,01 + 1000*0,05) / 10000 = 0,014
    expect(weightedAverageRate(items)).toBeCloseTo(0.014, 10);
  });

  it("renvoie 0 sur un total nul plutôt que NaN", () => {
    expect(weightedAverageRate([{ balance: 0, rate: 0.03 }])).toBe(0);
    expect(weightedAverageRate([])).toBe(0);
  });
});

describe("upsertByDate", () => {
  it("remplace l'entrée du même jour au lieu d'en créer une seconde", () => {
    const arr = [{ date: "2026-01-01", v: 1 }];
    const out = upsertByDate(arr, { date: "2026-01-01", v: 2 });
    expect(out).toHaveLength(1);
    expect(out[0].v).toBe(2);
  });

  it("insère et retrie une date antérieure", () => {
    const arr = [{ date: "2026-01-02", v: 2 }];
    const out = upsertByDate(arr, { date: "2026-01-01", v: 1 });
    expect(out.map((e) => e.date)).toEqual(["2026-01-01", "2026-01-02"]);
  });

  it("ne mute pas le tableau d'origine", () => {
    const arr = [{ date: "2026-01-01", v: 1 }];
    upsertByDate(arr, { date: "2026-01-01", v: 2 });
    expect(arr[0].v).toBe(1);
  });
});

describe("rebaseTo100", () => {
  it("démarre à la première date où TOUTES les séries sont disponibles", () => {
    const merged = [
      { date: "2026-01-01", a: 10, b: null },
      { date: "2026-01-02", a: 20, b: 50 },
      { date: "2026-01-03", a: 30, b: 100 },
    ];
    const out = rebaseTo100(merged, ["a", "b"]);
    expect(out).toHaveLength(2);
    expect(out[0]).toEqual({ date: "2026-01-02", a: 100, b: 100 });
    expect(out[1].a).toBeCloseTo(150, 6);
    expect(out[1].b).toBeCloseTo(200, 6);
  });

  it("renvoie un tableau vide si aucune date commune", () => {
    expect(rebaseTo100([{ date: "2026-01-01", a: 1, b: null }], ["a", "b"])).toEqual([]);
  });

  it("reporte la dernière valeur connue sur un jour sans cotation", () => {
    // Cas réel : un férié américain au milieu d'une semaine française. Le
    // Nasdaq ne cote pas, le CAC si. Sans report, la courbe de l'indice se
    // coupait ce jour-là.
    const merged = [
      { date: "2026-01-02", portefeuille: 100, nasdaq: 200 },
      { date: "2026-01-03", portefeuille: 110, nasdaq: null },
      { date: "2026-01-04", portefeuille: 120, nasdaq: 240 },
    ];
    const out = rebaseTo100(merged, ["portefeuille", "nasdaq"]);
    expect(out).toHaveLength(3);
    // Le 03, l'indice garde sa valeur du 02 : base 100, inchangé.
    expect(out[1].nasdaq).toBeCloseTo(100, 6);
    expect(out[1].portefeuille).toBeCloseTo(110, 6);
    expect(out[2].nasdaq).toBeCloseTo(120, 6);
  });

  it("ne remonte jamais avant la première cotation réelle d'une série", () => {
    // Un indice ajouté récemment ne doit pas se voir inventer un passé : le
    // rebasage commun démarre à sa première valeur, pas avant.
    const merged = [
      { date: "2026-01-01", portefeuille: 100, or: null },
      { date: "2026-01-02", portefeuille: 110, or: null },
      { date: "2026-01-03", portefeuille: 120, or: 2000 },
      { date: "2026-01-04", portefeuille: 132, or: 2100 },
    ];
    const out = rebaseTo100(merged, ["portefeuille", "or"]);
    expect(out).toHaveLength(2);
    expect(out[0].date).toBe("2026-01-03");
    expect(out[0]).toMatchObject({ portefeuille: 100, or: 100 });
    expect(out[1].or).toBeCloseTo(105, 6);
  });

  it("aligne trois séries de calendriers différents sur une base commune", () => {
    const merged = [
      { date: "2026-01-02", valeur: 1000, cac40: 7500, nasdaq: 15000 },
      { date: "2026-01-03", valeur: 1010, cac40: null, nasdaq: 15150 }, // férié FR
      { date: "2026-01-06", valeur: 1020, cac40: 7650, nasdaq: null }, // férié US
    ];
    const out = rebaseTo100(merged, ["valeur", "cac40", "nasdaq"]);
    expect(out).toHaveLength(3);
    // Chaque point porte les TROIS séries : plus aucun trou dans le tracé.
    out.forEach((row) => {
      expect(row.valeur).toBeDefined();
      expect(row.cac40).toBeDefined();
      expect(row.nasdaq).toBeDefined();
    });
    expect(out[1].cac40).toBeCloseTo(100, 6); // reportée du 02
    expect(out[2].nasdaq).toBeCloseTo(101, 6); // reportée du 03
  });
});

describe("seriesIndisponibles", () => {
  it("repère une série sans aucune valeur", () => {
    // C'était le cas de nasdaq, msciEmerging et or : proposés à la sélection
    // mais jamais collectés, donc vides pour toujours.
    const merged = [
      { date: "2026-01-01", valeur: 100, cac40: 7500, nasdaq: null },
      { date: "2026-01-02", valeur: 110, cac40: 7600, nasdaq: null },
    ];
    expect(seriesIndisponibles(merged, ["cac40", "nasdaq"])).toEqual(["nasdaq"]);
  });

  it("ne signale pas une série simplement trouée", () => {
    const merged = [
      { date: "2026-01-01", nasdaq: 15000 },
      { date: "2026-01-02", nasdaq: null },
    ];
    expect(seriesIndisponibles(merged, ["nasdaq"])).toEqual([]);
  });

  it("traite un historique vide sans lever", () => {
    expect(seriesIndisponibles([], ["nasdaq"])).toEqual(["nasdaq"]);
  });
});

describe("opérations boursières", () => {
  it("ACHAT : les frais sont amortis dans le nouveau PRU", () => {
    const r = computeBuyOperation(null, { quantity: 10, price: 100, fees: 5 });
    expect(r.newQuantity).toBe(10);
    expect(r.newPru).toBeCloseTo(100.5, 10); // (1000 + 5) / 10
    expect(r.montantNet).toBe(1005);
    expect(r.newTotalBuyFees).toBe(5);
  });

  it("ACHAT sur position existante : moyenne pondérée des PRU", () => {
    const pos = { quantity: 10, pru: 100, totalBuyFees: 0 };
    const r = computeBuyOperation(pos, { quantity: 10, price: 200, fees: 0 });
    expect(r.newQuantity).toBe(20);
    expect(r.newPru).toBe(150);
  });

  it("VENTE : ne modifie pas le PRU et déduit les frais du montant reçu", () => {
    // Position cohérente avec computeBuyOperation : 10 titres achetés à 99 €
    // avec 10 € de frais donnent un PRU de 100 € — les frais d'achat sont
    // DANS le PRU. L'ancienne fixture (pru 100 + totalBuyFees 10) était
    // impossible à produire, ce qui masquait le double comptage des frais.
    const pos = computeBuyOperation(null, { quantity: 10, price: 99, fees: 10 });
    expect(pos.newPru).toBeCloseTo(100, 10);

    const r = computeSellOperation(
      { quantity: pos.newQuantity, pru: pos.newPru, totalBuyFees: pos.newTotalBuyFees },
      { quantity: 5, price: 120, fees: 3 }
    );
    expect(r.montantNet).toBe(597); // 5*120 - 3
    expect(r.newQuantity).toBe(5);
    // PV = (120 - 100) * 5 - frais de vente 3 = 97.
    // Les frais d'ACHAT ne sont pas re-soustraits : le PRU les contient déjà.
    expect(r.plusValueRealisee).toBeCloseTo(97, 10);
    expect(r.newTotalBuyFees).toBeCloseTo(5, 10);
  });

  it("VENTE : les frais d'achat ne sont comptés qu'une seule fois", () => {
    // Achat de 10 titres à 100 € + 5 € de frais = 1005 € décaissés.
    // Revente immédiate des 10 titres à 100 € sans frais = 1000 € reçus.
    // La perte réelle est donc de 5 € — exactement les frais d'achat.
    const buy = computeBuyOperation(null, { quantity: 10, price: 100, fees: 5 });
    const sell = computeSellOperation(
      { quantity: buy.newQuantity, pru: buy.newPru, totalBuyFees: buy.newTotalBuyFees },
      { quantity: 10, price: 100, fees: 0 }
    );
    expect(sell.plusValueRealisee).toBeCloseTo(-5, 10);
  });

  it("VENTE à perte : plus-value négative", () => {
    const pos = { quantity: 10, pru: 100, totalBuyFees: 0 };
    expect(computeSellOperation(pos, { quantity: 10, price: 80 }).plusValueRealisee).toBe(-200);
  });

  it("VENTE totale : le stock de frais d'achat retombe à 0 sans passer négatif", () => {
    const pos = { quantity: 10, pru: 100, totalBuyFees: 10 };
    expect(computeSellOperation(pos, { quantity: 10, price: 100 }).newTotalBuyFees).toBe(0);
  });

  it("tolère des valeurs texte issues d'un formulaire", () => {
    const r = computeBuyOperation(null, { quantity: "10", price: "100", fees: "5" });
    expect(r.newPru).toBeCloseTo(100.5, 10);
  });
});

describe("generateOperationHash / sanitizeOperation", () => {
  it("normalise casse et espaces pour détecter les doublons", () => {
    const a = generateOperationHash({ date: "2026-01-01", asset: "Air Liquide", type: "achat", quantity: 10, price: 175.2 });
    const b = generateOperationHash({ date: "2026-01-01", asset: "AIRLIQUIDE", type: "ACHAT", quantity: 10, price: 175.2 });
    expect(a).toBe(b);
  });

  it("distingue deux ordres différents", () => {
    const a = generateOperationHash({ date: "2026-01-01", asset: "AI", type: "ACHAT", quantity: 10, price: 175 });
    const b = generateOperationHash({ date: "2026-01-01", asset: "AI", type: "VENTE", quantity: 10, price: 175 });
    expect(a).not.toBe(b);
  });

  it("distingue deux versements du même jour par leur montant", () => {
    // Sans montant, l'empreinte se réduisait à date + type : le second
    // versement de la journée était rejeté comme doublon.
    const a = generateOperationHash({ date: "2026-01-01", asset: null, type: "VERSEMENT", amount: 2000 });
    const b = generateOperationHash({ date: "2026-01-01", asset: null, type: "VERSEMENT", amount: 500 });
    expect(a).not.toBe(b);
    // Un montant en texte ou en montantNet reste le même versement.
    expect(generateOperationHash({ date: "2026-01-01", type: "VERSEMENT", montantNet: "2000" })).toBe(a);
  });

  it("ne persiste pas le nom du courtier", () => {
    const clean = sanitizeOperation({
      id: "1", date: "2026-01-01", asset: "AI", type: "ACHAT", quantity: 1, price: 10,
      fees: 0, broker: "Boursorama", accountNumber: "12345678",
    });
    expect(clean).not.toHaveProperty("broker");
    expect(clean).not.toHaveProperty("accountNumber");
    expect(clean.asset).toBe("AI");
  });
});

describe("dividendes", () => {
  it("rendement sur cours et sur prix de revient", () => {
    expect(dividendYieldOnPrice(5, 100)).toBe(5);
    expect(dividendYieldOnCost(5, 50)).toBe(10);
  });

  it("renvoie 0 plutôt qu'Infinity sur un dénominateur nul", () => {
    expect(dividendYieldOnPrice(5, 0)).toBe(0);
    expect(dividendYieldOnCost(5, 0)).toBe(0);
  });

  it("agrège le portefeuille", () => {
    const s = computeDividendSummary([
      { ticker: "A", quantity: 10, pru: 100, current_price: 200, annual_dividend: 5 },
    ]);
    expect(s.totalAnnualDividend).toBe(50);
    expect(s.monthlyAverage).toBeCloseTo(50 / 12, 10);
    expect(s.portfolioYieldOnValue).toBeCloseTo(2.5, 10);
    expect(s.portfolioYieldOnCost).toBeCloseTo(5, 10);
  });
});

// ─── Métriques de performance ────────────────────────────────────────────────

/** Historique synthétique : `days` jours consécutifs à partir de 2026-01-01. */
function makeHistory(values, { capital = null, startDay = 1 } = {}) {
  return values.map((valeur, i) => ({
    date: `2026-01-${String(startDay + i).padStart(2, "0")}`,
    valeur,
    ...(capital ? { capital: capital[i] } : {}),
  }));
}

describe("computeDailyReturns", () => {
  it("neutralise un apport de capital pour ne pas le compter en performance", () => {
    const history = [
      { date: "2026-01-01", valeur: 1000, capital: 1000 },
      { date: "2026-01-02", valeur: 2000, capital: 2000 }, // +1000 versés, 0 % de perf
    ];
    expect(computeDailyReturns(history)[0].r).toBeCloseTo(0, 10);
  });

  it("mesure la vraie performance hors flux", () => {
    const history = [
      { date: "2026-01-01", valeur: 1000, capital: 1000 },
      { date: "2026-01-02", valeur: 1100, capital: 1000 },
    ];
    expect(computeDailyReturns(history)[0].r).toBeCloseTo(10, 10);
  });

  it("renvoie un tableau vide en dessous de 2 points", () => {
    expect(computeDailyReturns([{ date: "2026-01-01", valeur: 1 }])).toEqual([]);
    expect(computeDailyReturns(null)).toEqual([]);
  });
});

describe("computeTWR", () => {
  it("refuse d'annualiser sur un historique trop court", () => {
    const twr = computeTWR(makeHistory([100, 102]));
    expect(twr.annualizedPct).toBeNull();
    expect(twr.reliable).toBe(false);
    expect(twr.totalReturnPct).toBeCloseTo(2, 6);
  });

  it("annualise au-delà du seuil", () => {
    const values = Array.from({ length: MIN_DAYS_FOR_ANNUALIZATION + 10 }, (_, i) => 100 + i);
    const history = values.map((valeur, i) => ({
      date: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10),
      valeur,
    }));
    const twr = computeTWR(history);
    expect(twr.reliable).toBe(true);
    expect(twr.annualizedPct).toBeGreaterThan(0);
  });

  it("renvoie null sans données", () => {
    expect(computeTWR([])).toBeNull();
  });
});

describe("computeVolatility", () => {
  it("renvoie null en dessous du seuil d'échantillon", () => {
    expect(computeVolatility(makeHistory([100, 101, 102]))).toBeNull();
  });

  it("renvoie 0 sur une série parfaitement stable", () => {
    const history = Array.from({ length: 40 }, (_, i) => ({
      date: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10),
      valeur: 100,
    }));
    expect(computeVolatility(history)).toBeCloseTo(0, 10);
  });
});

describe("computeMaxDrawdown", () => {
  it("mesure la pire baisse depuis un plus haut", () => {
    const dd = computeMaxDrawdown(makeHistory([100, 120, 90, 130]));
    expect(dd.maxDrawdownPct).toBeCloseTo(-25, 6); // 120 -> 90
    expect(dd.troughDate).toBe("2026-01-03");
  });

  it("signale une baisse non encore récupérée", () => {
    const dd = computeMaxDrawdown(makeHistory([100, 120, 90]));
    expect(dd.stillInDrawdown).toBe(true);
    expect(dd.recoveryDays).toBeNull();
  });

  it("renvoie 0 sur une série qui ne fait que monter", () => {
    expect(computeMaxDrawdown(makeHistory([100, 110, 120])).maxDrawdownPct).toBe(0);
  });

  it("renvoie null en dessous de 2 points", () => {
    expect(computeMaxDrawdown([{ date: "2026-01-01", valeur: 100 }])).toBeNull();
  });
});

describe("computeDrawdownSeries", () => {
  it("est à 0 sur les nouveaux plus hauts et négatif en dessous", () => {
    const s = computeDrawdownSeries(makeHistory([100, 120, 90]));
    expect(s[1].ddPct).toBe(0);
    expect(s[2].ddPct).toBeCloseTo(-25, 6);
    expect(s[2].peak).toBe(120);
  });
});

describe("computeBestWorst", () => {
  it("identifie le meilleur et le pire jour", () => {
    const r = computeBestWorst(makeHistory([100, 110, 99]));
    expect(r.bestDay.r).toBeCloseTo(10, 6);
    expect(r.worstDay.r).toBeCloseTo(-10, 6);
  });
});

describe("computeAlphaBeta", () => {
  /** Historique portefeuille + indice dont les variations quotidiennes oscillent. */
  const makeIndexed = (leverage) => {
    let valeur = 100;
    let index = 3000;
    return Array.from({ length: 30 }, (_, i) => {
      const rb = i % 2 === 0 ? 0.01 : -0.005;
      const row = {
        date: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10),
        valeur,
        sp500: index,
      };
      valeur *= 1 + rb * leverage;
      index *= 1 + rb;
      return row;
    });
  };

  it("trouve un bêta de 1 quand le portefeuille réplique l'indice", () => {
    const r = computeAlphaBeta(makeIndexed(1), "sp500");
    expect(r.beta).toBeCloseTo(1, 6);
    expect(r.alphaAnnualizedPct).toBeCloseTo(0, 4);
  });

  it("trouve un bêta de 2 sur un portefeuille deux fois plus volatil", () => {
    expect(computeAlphaBeta(makeIndexed(2), "sp500").beta).toBeCloseTo(2, 6);
  });

  it("renvoie null si l'indice de référence est figé (régression indéterminée)", () => {
    const plat = Array.from({ length: 30 }, (_, i) => ({
      date: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10),
      valeur: 100 + i,
      sp500: 3000,
    }));
    expect(computeAlphaBeta(plat, "sp500")).toBeNull();
  });

  it("renvoie null sur un échantillon trop petit", () => {
    expect(computeAlphaBeta(makeHistory([100, 101]), "sp500")).toBeNull();
  });
});

describe("computeXIRR", () => {
  it("renvoie null sur une période trop courte pour être annualisée", () => {
    expect(computeXIRR(makeHistory([100, 110], { capital: [100, 100] }))).toBeNull();
  });

  it("approche le taux réel sur un investissement unique doublé en un an", () => {
    const history = [
      { date: "2025-01-01", valeur: 1000, capital: 1000 },
      { date: "2026-01-01", valeur: 2000, capital: 1000 },
    ];
    expect(computeXIRR(history)).toBeCloseTo(100, 0);
  });
});

describe("computeSharpeRatio", () => {
  it("renvoie null quand l'historique ne permet pas d'annualiser", () => {
    expect(computeSharpeRatio(makeHistory([100, 101]))).toBeNull();
  });
});

describe("computeRollingPerformance", () => {
  it("renvoie null sur les fenêtres non couvertes par l'historique", () => {
    const r = computeRollingPerformance(makeHistory([100, 110]));
    expect(r.y1).toBeNull();
    expect(r.sinceOrigin).toBeCloseTo(10, 6);
  });
});

describe("computeFeeEfficiency", () => {
  it("rapporte les frais au gain total", () => {
    const r = computeFeeEfficiency([{ fees: 10, plusValueRealisee: 90 }], 10);
    expect(r.totalFees).toBe(10);
    expect(r.totalGain).toBe(100);
    expect(r.ratioPct).toBeCloseTo(10, 6);
  });

  it("renvoie null plutôt qu'une division par zéro", () => {
    expect(computeFeeEfficiency([], 0).ratioPct).toBeNull();
  });
});

describe("computeTSR", () => {
  it("le rendement dividendes inclus dépasse celui hors dividendes", () => {
    const history = [
      { date: "2026-01-01", valeur: 1000, capital: 1000 },
      { date: "2026-06-01", valeur: 1100, capital: 1000 },
    ];
    const r = computeTSR(history, [{ type: "DIVIDENDE", date: "2026-03-01", amount: 50 }]);
    // Les dividendes sont crédités sur la poche de cash : ils sont donc déjà
    // dans la valeur du portefeuille, et donc dans le TWR (+10 % ici). C'est
    // le rendement HORS dividendes qui se reconstitue en les retranchant.
    expect(r.withDividends).toBeCloseTo(10, 6);
    expect(r.withDividends).toBeGreaterThan(r.withoutDividends);
    expect(r.dividendsInPeriod).toBe(50);
  });

  it("ne compte plus un versement comme du rendement", () => {
    // Portefeuille strictement stable, mais alimenté de 1 000 € en cours de
    // route. L'ancienne version rapportait la valeur finale au capital de
    // départ et affichait +100 % de rendement.
    const history = [
      { date: "2026-01-01", valeur: 1000, capital: 1000 },
      { date: "2026-06-01", valeur: 2000, capital: 2000 },
    ];
    const r = computeTSR(history, []);
    expect(r.withDividends).toBeCloseTo(0, 6);
    expect(r.withoutDividends).toBeCloseTo(0, 6);
  });

  it("ignore les dividendes hors période", () => {
    const history = [
      { date: "2026-01-01", valeur: 1000, capital: 1000 },
      { date: "2026-06-01", valeur: 1100, capital: 1000 },
    ];
    expect(computeTSR(history, [{ type: "DIVIDENDE", date: "2025-01-01", amount: 50 }]).dividendsInPeriod).toBe(0);
  });
});

describe("computeDiversificationScore", () => {
  it("donne 100 à une répartition parfaitement égale", () => {
    const r = computeDiversificationScore([
      { name: "a", value: 100 },
      { name: "b", value: 100 },
    ]);
    expect(r.score).toBeCloseTo(100, 6);
  });

  it("donne 0 sur une classe unique", () => {
    expect(computeDiversificationScore([{ name: "a", value: 100 }]).score).toBe(0);
  });

  it("gère un patrimoine vide sans NaN", () => {
    expect(computeDiversificationScore([]).score).toBe(0);
    expect(computeDiversificationScore(null).score).toBe(0);
  });

  it("pénalise une répartition déséquilibrée", () => {
    const desequilibre = computeDiversificationScore([
      { name: "a", value: 990 },
      { name: "b", value: 10 },
    ]);
    expect(desequilibre.score).toBeLessThan(20);
  });
});

describe("filterHistoryByRange", () => {
  const history = [
    { date: "2025-01-15", valeur: 1 },
    { date: "2026-01-15", valeur: 2 },
    { date: "2026-03-15", valeur: 3 },
  ];

  it("MAX ne filtre rien", () => {
    expect(filterHistoryByRange(history, "MAX")).toHaveLength(3);
  });

  it("YTD part du 1er janvier de la dernière date", () => {
    expect(filterHistoryByRange(history, "YTD").map((h) => h.date)).toEqual(["2026-01-15", "2026-03-15"]);
  });

  it("1M ne garde que le dernier mois", () => {
    expect(filterHistoryByRange(history, "1M")).toHaveLength(1);
  });
});

describe("guessEnvelope", () => {
  it.each([
    ["Assurance-Vie Linxea", "AV"],
    ["PEA Bourso", "PEA"],
    ["Mon PER", "PER"],
    ["Compte-titres ordinaire", "CTO"],
    ["Livret A", "Livret"],
    ["", "Livret"],
  ])("%s -> %s", (name, expected) => {
    expect(guessEnvelope(name)).toBe(expected);
  });

  it("ne confond pas « perso » avec un PER", () => {
    expect(guessEnvelope("Livret perso")).not.toBe("PER");
  });
});

describe("computePeaAge", () => {
  it("renvoie null sans date d'ouverture", () => {
    expect(computePeaAge(null)).toBeNull();
  });

  it("marque un PEA de plus de 5 ans comme fiscalement mûr", () => {
    const old = new Date();
    old.setFullYear(old.getFullYear() - 7);
    const r = computePeaAge(old.toISOString().slice(0, 10));
    expect(r.eligible).toBe(true);
    expect(r.monthsRemaining).toBe(0);
    expect(r.years).toBeGreaterThanOrEqual(6);
  });

  it("compte les mois restants pour un PEA récent", () => {
    const recent = new Date();
    recent.setFullYear(recent.getFullYear() - 1);
    const r = computePeaAge(recent.toISOString().slice(0, 10));
    expect(r.eligible).toBe(false);
    expect(r.monthsRemaining).toBeGreaterThan(0);
  });

  it("compte au jour près : un retrait la veille des 5 ans clôture encore le plan", () => {
    const le = (iso) => computePeaAge("2021-12-31", new Date(`${iso}T12:00:00`));
    expect(le("2026-12-22")).toMatchObject({ eligible: false, years: 4, months: 11, monthsRemaining: 1 });
    expect(le("2026-12-30").eligible).toBe(false);
    expect(le("2026-12-31")).toMatchObject({ eligible: true, years: 5, months: 0, monthsRemaining: 0 });
    // Ouvert un 31 : le mois est plein au dernier jour d'un mois plus court.
    expect(computePeaAge("2026-01-31", new Date("2026-02-28T12:00:00"))).toMatchObject({ years: 0, months: 1 });
  });
});

describe("simulation", () => {
  it("solveMonthlyForTarget renvoie 0 si l'objectif est déjà atteint sans effort", () => {
    expect(
      solveMonthlyForTarget({ target: 1000, currentTotal: 5000, livretsRate: 0.02, bourseRate: 0.06, years: 5 })
    ).toBe(0);
  });

  it("solveMonthlyForTarget : le versement trouvé permet bien d'atteindre la cible", () => {
    const params = { target: 100000, currentTotal: 10000, livretsRate: 0.02, bourseRate: 0.06, years: 10 };
    const monthly = solveMonthlyForTarget(params);
    const t = (params.livretsRate + params.bourseRate) / 2;
    const growth = (1 + t) ** params.years;
    const projected = params.currentTotal * growth + (monthly * 12 * (growth - 1)) / t;
    expect(projected).toBeCloseTo(params.target, 4);
  });

  it("assuranceMensuelle : 200 000 € à 0,20 %/an = 33,33 €/mois", () => {
    expect(assuranceMensuelle(200000, 0.2)).toBeCloseTo(33.33, 2);
  });

  it("applyInflation érode le pouvoir d'achat des années futures", () => {
    const out = applyInflation([100, 100, 100], 10);
    expect(out[0]).toBe(100);
    expect(out[1]).toBeCloseTo(90.909, 3);
    expect(out[2]).toBeCloseTo(82.645, 3);
  });
});

describe("variationDuJour", () => {
  const ligne = (q, veille, cours, extra = {}) => ({
    quantity: q, previousClose: veille, current_price: cours, ...extra,
  });

  it("un jour sans mouvement de cours : variation nulle", () => {
    const v = variationDuJour([ligne(10, 100, 100)], 500);
    expect(v.montant).toBe(0);
    expect(v.pourcentage).toBe(0);
    expect(v.exploitable).toBe(true);
  });

  it("calcule la variation sur la clôture de la veille, cash inclus au dénominateur", () => {
    // 10 titres passés de 100 à 102 : +20 €. Base : 1 000 € de titres + 500 €
    // de cash = 1 500 €, soit +1,333 %.
    const v = variationDuJour([ligne(10, 100, 102)], 500);
    expect(v.montant).toBeCloseTo(20, 6);
    expect(v.base).toBeCloseTo(1500, 6);
    expect(v.pourcentage).toBeCloseTo((20 / 1500) * 100, 6);
  });

  it("un versement du jour ne crée AUCUNE performance", () => {
    // Même séance, mêmes cours : seul le cash a grossi de 1 000 €. Le montant
    // de variation ne doit pas bouger d'un centime — un versement n'est pas
    // un gain. C'était tout l'enjeu de ne pas s'appuyer sur un écart de
    // valorisation d'un jour à l'autre.
    const positions = [ligne(10, 100, 102)];
    const avant = variationDuJour(positions, 500);
    const apres = variationDuJour(positions, 1500);
    expect(apres.montant).toBeCloseTo(avant.montant, 6);
    // Le pourcentage, lui, se dilue : la même performance rapportée à un
    // capital plus gros. C'est voulu et mathématiquement correct.
    expect(apres.pourcentage).toBeLessThan(avant.pourcentage);
  });

  it("un lundi se compare au vendredi, sans calendrier à tenir", () => {
    // `previousClose` vaut la clôture de vendredi : la fonction n'a aucune
    // date à manipuler, donc aucun week-end ni férié à connaître.
    const v = variationDuJour([ligne(5, 200 /* vendredi */, 190 /* lundi */)], 0);
    expect(v.montant).toBeCloseTo(-50, 6);
    expect(v.pourcentage).toBeCloseTo(-5, 6);
  });

  it("convertit les lignes en devise étrangère", () => {
    // 10 titres à +2 $, taux 0,90 € pour 1 $ → +18 €.
    const v = variationDuJour([ligne(10, 100, 102, { currency: "USD", fxRate: 0.9 })], 0);
    expect(v.montant).toBeCloseTo(18, 6);
    expect(v.base).toBeCloseTo(900, 6);
  });

  it("ignore une ligne sans clôture de veille au lieu de la compter à zéro", () => {
    const v = variationDuJour(
      [ligne(10, 100, 102), ligne(10, null, 50)],
      0
    );
    // Seule la première ligne compte, dans les DEUX termes.
    expect(v.montant).toBeCloseTo(20, 6);
    expect(v.base).toBeCloseTo(1000, 6);
    expect(v.lignesIgnorees).toBe(1);
  });

  it("refuse une clôture de veille à zéro, qui donnerait −100 %", () => {
    const v = variationDuJour([ligne(10, 0, 102)], 0);
    expect(v.exploitable).toBe(false);
    expect(v.lignesIgnorees).toBe(1);
  });

  it("se déclare inexploitable sur un portefeuille sans cours", () => {
    expect(variationDuJour([], 1000).exploitable).toBe(false);
  });
});
