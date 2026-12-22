/**
 * Résultat net par ligne : présent dans Performance, et identique au Bilan.
 *
 * Le chiffre n'existait que dans Stratégie & Logs → Bilan, où les frais étaient
 * soustraits deux fois. Ces tests passent par les vrais écrans : c'est le
 * branchement qui manquait, pas seulement le calcul.
 */
import { describe, it, expect } from "vitest";
import { render, screen, within, fireEvent } from "@testing-library/react";

import PerformanceTab from "./BoursePerformance";
import AssetStats from "./AssetStats";
import { ToastProvider } from "../lib/ToastContext";

// PRU 100,50 € : les 5 € de frais d'achat y sont déjà.
// Air Liquide : réalisé 4 × (120 − 100,50) − 2 = 76 € ; latent 6 × (115 − 100,50) = 87 € ;
// dividende 18 € → 181 € net sur 1 005 € engagés, soit 18,0 %.
// Orange, soldée : réalisé 10 × (9 − 10) = −10 €.
const BOURSE = {
  envelope: "PEA",
  cash_pocket: 0,
  positions: [
    { id: "p1", ticker: "AI.PA", name: "Air Liquide", quantity: 6, pru: 100.5, current_price: 115, type: "Action" },
  ],
  operations: [
    { id: "o5", date: "2026-05-20", type: "DIVIDENDE", asset: "AI.PA", amount: 18, montantNet: 18, fees: 0 },
    { id: "o4", date: "2026-05-04", type: "VENTE", asset: "AI.PA", quantity: 4, price: 120, fees: 2, montantNet: 478, plusValueRealisee: 76 },
    { id: "o3", date: "2026-04-01", type: "VENTE", asset: "ORA.PA", quantity: 10, price: 9, fees: 0, montantNet: 90, plusValueRealisee: -10 },
    { id: "o2", date: "2026-01-06", type: "ACHAT", asset: "ORA.PA", quantity: 10, price: 10, fees: 0, montantNet: 100 },
    { id: "o1", date: "2026-01-05", type: "ACHAT", asset: "AI.PA", quantity: 10, price: 100, fees: 5, montantNet: 1005 },
  ],
};

const rien = () => {};
const performance = (bourse = BOURSE) =>
  render(
    <ToastProvider>
      <PerformanceTab
        bourse={bourse} bourseHistory={[]} setBourseHistory={rien} bourseGainAbs={0}
        trackLoading={false} trackError={null} captureSnapshot={rien}
        hasEnoughHistory={false} hasEnoughBase100={false} perfRange="MAX" setPerfRange={rien}
        selectedBenchmarks={[]} setSelectedBenchmarks={rien}
        showDividendsReinvested={false} setShowDividendsReinvested={rien}
        apercuRecalcul={null} recalculEnCours={false}
        onPreparerRecalcul={rien} onValiderRecalcul={rien} onAnnulerRecalcul={rien}
      />
    </ToastProvider>
  );

/** Espaces insécables et signe moins ramenés à des caractères simples. */
const texte = (el) => el.textContent.replace(/[\u00a0\u202f]/g, " ").replace(/\u2212/g, "-");
const carte = () => screen.getByText("Résultat net par ligne").closest(".rounded-2xl");
const rangee = (nom) => within(carte()).getByRole("button", { name: new RegExp(nom) });
const total = () => texte(screen.getByTestId("total-resultat"));
const voirVendues = () => fireEvent.click(rangee("Actions vendues"));
/** Le détail se déplie sous la rangée. */
const detail = (nom) => {
  fireEvent.click(rangee(nom));
  return texte(rangee(nom).closest("li"));
};

describe("Performance — résultat net par ligne", () => {
  it("donne une rangée par action, et le détail en euros au clic, même sans historique", () => {
    performance();
    expect(texte(rangee("Air Liquide"))).toMatch(/\+181 €\+18,0 %/);
    const d = detail("Air Liquide");
    expect(d).toMatch(/Ventes \+76,00 €/);
    expect(d).toMatch(/Latent \+87,00 €/);
    expect(d).toMatch(/Dividendes \+18,00 €/);
  });

  it("range les actions vendues derrière un bouton, et les compte dans le total", () => {
    performance();
    expect(total()).toMatch(/\+171 €/);
    expect(within(carte()).queryByRole("button", { name: /ORA\.PA/ })).toBeNull();
    expect(texte(rangee("Actions vendues"))).toMatch(/\(1\).*-10 €/);
    voirVendues();
    expect(texte(rangee("ORA.PA"))).toMatch(/-10 €/);
  });

  it("nomme les gains et les pertes d'une ligne qui a connu les deux, même s'ils s'annulent", () => {
    const vente = (id, plusValueRealisee) => ({ id, date: "2026-06-02", type: "VENTE", asset: "ORA.PA", quantity: 5, price: 10, fees: 0, montantNet: 50, plusValueRealisee });
    performance({ ...BOURSE, positions: [], operations: [vente("g", 60), vente("p", -60)] });
    voirVendues();
    expect(detail("ORA.PA")).toMatch(/Ventes 0,00 € \(gains \+60,00 €, pertes -60,00 €\)/);
  });

  it("n'affiche pas la carte quand il n'y a ni ligne ni ordre", () => {
    performance({ ...BOURSE, positions: [], operations: [] });
    expect(screen.queryByText("Résultat net par ligne")).toBeNull();
  });

  it("se lit année par année, puis après impôt, total compris", () => {
    performance({ ...BOURSE, noms: { "ORA.PA": "Orange" }, peaOuverture: "2015-01-01" });
    voirVendues();
    expect(rangee("Orange")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Après impôt" }));
    // PEA de plus de cinq ans : 18,6 % de 171 € = 31,81 €.
    expect(total()).toMatch(/\+139 €/);
    fireEvent.click(screen.getByRole("button", { name: "Après impôt" }));

    fireEvent.click(screen.getByRole("button", { name: "2026" }));
    expect(screen.getByRole("button", { name: "2026" })).toHaveAttribute("aria-pressed", "true");
    // Le latent (87 €) n'appartient pas à l'année : 76 + 18 − 10.
    expect(total()).toMatch(/\+84 €/);
    expect(detail("Air Liquide")).not.toMatch(/Latent/);
  });

  it("masque chaque montant en mode discret", () => {
    performance();
    voirVendues();
    fireEvent.click(rangee("Air Liquide"));
    fireEvent.click(screen.getByRole("button", { name: "Après impôt" }));
    // Tout ce qui reste une fois les montants floutés retirés ne doit plus contenir d'euros.
    const copie = carte().cloneNode(true);
    expect(copie.querySelectorAll(".ghost-blur").length).toBeGreaterThan(6);
    copie.querySelectorAll(".ghost-blur").forEach((m) => m.remove());
    expect(copie.textContent).not.toMatch(/€/);
  });

  it("ajoute le résultat net en euros au taux de rendement interne", () => {
    performance();
    const net = screen.getByTestId("tri-net-AI.PA");
    expect(texte(net)).toMatch(/\+181,00 €/);
    expect(net).toHaveClass("ghost-blur");
  });
});

describe("Bilan — même chiffre que Performance", () => {
  it("affiche 181 € et 18,0 % pour la même ligne", () => {
    render(<AssetStats bourse={BOURSE} />);
    const bouton = screen.getByRole("button", { name: /AI\.PA/ });
    expect(texte(bouton)).toMatch(/18,0 %/);
    fireEvent.click(bouton);
    expect(texte(screen.getByText("Résultat net").parentElement)).toMatch(/181,00 €/);
  });
});
