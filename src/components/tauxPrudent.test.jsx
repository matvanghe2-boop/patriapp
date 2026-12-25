/** Les projections s'ouvrent sur un taux prudent ; le taux mesuré reste au choix, et le calcul ne change pas. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import CoutDesFrais from "./CoutDesFrais";
import SuiviDividendes from "./SuiviDividendes";
import { coutDesFrais } from "../lib/performanceComparee";
import { serieAvecProjection } from "../../shared/dividendes";
import { REPERES_TAUX } from "../lib/tauxProjection";
import { eur } from "../lib/finance";

const texte = (n) => n.textContent.replace(/[\s\u202f\u00a0]+/g, " ");
const lisible = (euros) => eur(euros).replace(/[\s\u202f\u00a0]+/g, " ");
const choix = (nom) => within(screen.getByRole("group", { name: nom }));

beforeEach(() => {
  window.localStorage.clear();
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
});

describe("le coût des frais", () => {
  const operations = [{ type: "ACHAT", quantity: 10, price: 100, fees: 400 }];

  it("s'ouvre sur « Prudent », même après une année à 38 %", () => {
    const { container } = render(<CoutDesFrais operations={operations} rendementAnnuelPct={38} />);
    const boutons = choix("Rendement de la projection");
    expect(boutons.getByRole("button", { name: /Prudent/ })).toHaveAttribute("aria-pressed", "true");
    expect(texte(container)).toContain(lisible(400 * 1.03 ** 20));

    // Le taux mesuré donne exactement ce que donnait la carte avant.
    fireEvent.click(boutons.getByRole("button", { name: /Le tien/ }));
    for (const p of coutDesFrais(operations, 38).projections) expect(texte(container)).toContain(lisible(p.valeur));
  });

  it("ne propose pas « Le tien » quand il n'est pas mesurable", () => {
    render(<CoutDesFrais operations={operations} rendementAnnuelPct={null} />);
    expect(choix("Rendement de la projection").getAllByRole("button")).toHaveLength(2);
  });
});

describe("la projection des dividendes", () => {
  const annee = new Date().getFullYear();
  const operations = [
    { id: "1", type: "DIVIDENDE", asset: "AI.PA", amount: 100, date: `${annee - 2}-05-12` },
    { id: "2", type: "DIVIDENDE", asset: "AI.PA", amount: 160, date: `${annee - 1}-05-12` },
  ];
  const positions = [{ ticker: "AI.PA", name: "Air Liquide", quantity: 100, pru: 150, current_price: 170, annual_dividend: 2 }];
  const bourse = { envelope: "PEA", positions, operations };

  it("s'ouvre sur « Prudent » ; « Le tien » et un taux saisi rendent les chiffres d'avant", () => {
    const { container } = render(<SuiviDividendes bourse={bourse} />);
    const attendu = (tauxForce) => serieAvecProjection(operations, positions, { anneesProjection: 10, tauxForce });
    const boutons = choix("Hausse des dividendes par an");
    expect(boutons.getByRole("button", { name: /Prudent/ })).toHaveAttribute("aria-pressed", "true");
    expect(attendu(REPERES_TAUX.dividendes.prudent).dernierProjete).toBeGreaterThan(0);
    expect(texte(container)).toContain(lisible(attendu(REPERES_TAUX.dividendes.prudent).dernierProjete));

    fireEvent.click(boutons.getByRole("button", { name: /Le tien/ }));
    expect(attendu(null).tauxRetenu).toBeCloseTo(60, 6);
    expect(texte(container)).toContain(lisible(attendu(null).dernierProjete));

    fireEvent.change(screen.getByLabelText(/Autre hausse par an/), { target: { value: "7" } });
    expect(texte(container)).toContain(lisible(attendu(7).dernierProjete));
    expect(boutons.queryByRole("button", { pressed: true })).toBeNull();
  });
});
