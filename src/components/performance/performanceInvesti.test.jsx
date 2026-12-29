/**
 * « Depuis le début » se mesure sur l'argent versé, pas depuis le premier relevé.
 *
 * Cas rapporté : +8,9 % affichés à côté de « +2 293 € pour 14 852 € investis »,
 * soit +15,4 %. Le suivi avait commencé après les premiers gains.
 */
import { describe, it, expect } from "vitest";
import { render, screen, within } from "@testing-library/react";
import PerformanceTab from "../BoursePerformance";
import { computeXIRR, performanceSurInvesti } from "../../lib/finance";
import { ToastProvider } from "../../lib/ToastContext";

const texte = (el) => el.textContent.replace(/[\u00a0\u202f]/g, " ");
const rien = () => {};
// 10 000 € versés, déjà 11 000 € au premier relevé, 12 100 € aujourd'hui.
const HISTORIQUE = [
  { date: "2026-01-05", valeur: 11000, capital: 10000 },
  { date: "2026-03-05", valeur: 11500, capital: 10000 },
  { date: "2026-06-05", valeur: 12100, capital: 10000 },
];
const monter = (periode) =>
  render(
    <ToastProvider>
      <PerformanceTab
        bourse={{ envelope: "PEA", cash_pocket: 0, positions: [], operations: [], peaVersements: 10000 }}
        bourseHistory={HISTORIQUE} setBourseHistory={rien} bourseGainAbs={0}
        trackLoading={false} trackError={null} captureSnapshot={rien}
        hasEnoughHistory hasEnoughBase100 perfRange={periode} setPerfRange={rien}
        selectedBenchmarks={[]} setSelectedBenchmarks={rien}
        apercuRecalcul={null} recalculEnCours={false}
        onPreparerRecalcul={rien} onValiderRecalcul={rien} onAnnulerRecalcul={rien}
      />
    </ToastProvider>
  );

describe("performanceSurInvesti", () => {
  it("rapporte le gain total à l'argent versé", () => {
    expect(performanceSurInvesti([{ date: "2026-12-28", valeur: 17145, capital: 14852 }])).toBeCloseTo(15.439, 3);
  });

  it("un versement n'est pas un gain : il compte des deux côtés", () => {
    const avant = { date: "2026-01-01", valeur: 1000, capital: 1000 };
    expect(performanceSurInvesti([avant, { date: "2026-02-01", valeur: 3000, capital: 3000 }])).toBe(0);
  });

  it("ne donne rien sans relevé, sans valeur ou sans argent investi", () => {
    expect(performanceSurInvesti([])).toBeNull();
    expect(performanceSurInvesti(undefined)).toBeNull();
    expect(performanceSurInvesti([{ date: "2026-01-01", valeur: 0, capital: 100 }])).toBeNull();
    expect(performanceSurInvesti([{ date: "2026-01-01", valeur: 500, capital: 0 }])).toBeNull();
    expect(performanceSurInvesti([{ date: "2026-01-01", valeur: 500, capital: -200 }])).toBeNull();
  });
});

describe("computeXIRR", () => {
  const an = (valeur, capital, fin) => [{ date: "2025-01-01", valeur, capital }, { date: "2026-01-01", ...fin }];

  it("ne compte pas les gains d'avant le premier relevé", () => {
    // 10 000 € versés, 11 000 € au premier relevé, 12 100 € un an après : +10 %, pas +21 %.
    expect(computeXIRR(an(11000, 10000, { valeur: 12100, capital: 10000 }))).toBeCloseTo(10, 1);
  });

  it("ne compte pas non plus une perte d'avant le premier relevé", () => {
    expect(computeXIRR(an(8000, 10000, { valeur: 8800, capital: 10000 }))).toBeCloseTo(10, 1);
  });

  it("garde les versements suivants à leur date", () => {
    // 11 000 × 1,1 + 1 000 versés le dernier jour = 13 100 : toujours +10 %.
    expect(computeXIRR(an(11000, 10000, { valeur: 13100, capital: 11000 }))).toBeCloseTo(10, 1);
  });

  it("part du premier relevé exploitable", () => {
    const h = [{ date: "2024-12-01", valeur: 0, capital: 10000 }, ...an(11000, 10000, { valeur: 12100, capital: 10000 })];
    expect(computeXIRR(h)).toBeCloseTo(10, 1);
  });
});

describe("Essentiel, depuis le début", () => {
  it("le grand chiffre et le bouton « Tout » portent sur l'argent investi", () => {
    monter("MAX");
    expect(texte(screen.getByTestId("performance-periode"))).toMatch(/^\+21(,0)? ?%$/);
    const periodes = screen.getByRole("group", { name: "Période du suivi" });
    expect(texte(within(periodes).getByRole("button", { name: /Tout/ }))).toMatch(/\+21 ?%/);
  });

  it("dit ce que le suivi seul a mesuré, avec sa date de départ", () => {
    monter("MAX");
    expect(texte(screen.getByTestId("performance-suivi"))).toMatch(/\+10(,0)? ?%/);
  });

  it("les autres périodes restent hors versements", () => {
    monter("3M");
    expect(texte(screen.getByTestId("performance-periode"))).not.toMatch(/21/);
    expect(screen.queryByTestId("performance-suivi")).toBeNull();
  });
});
