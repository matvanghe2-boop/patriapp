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
const tableau = () => screen.getByRole("table", { name: /Résultat net par ligne/i });
const rangee = (ticker) => within(tableau()).getByRole("row", { name: new RegExp(ticker.replace(".", "\\.")) });

describe("Performance — résultat net par ligne", () => {
  it("donne réalisé, latent, dividendes et net en euros, même sans historique", () => {
    performance();
    const cellules = within(rangee("AI.PA")).getAllByRole("cell").map(texte);
    expect(cellules.some((c) => /^\+76,00 €/.test(c))).toBe(true);
    expect(cellules.some((c) => /^\+87,00 €/.test(c))).toBe(true);
    expect(cellules.some((c) => /^\+18,00 €/.test(c))).toBe(true);
    expect(cellules.some((c) => /^\+181,00 €.*\+18,0 %/.test(c))).toBe(true);
  });

  it("garde les lignes soldées et les compte dans le total", () => {
    performance();
    expect(texte(rangee("ORA.PA"))).toMatch(/-10,00 €/);
    expect(texte(within(tableau()).getByRole("row", { name: /^Total/ }))).toMatch(/\+171,00 €/);
  });

  it("range les lignes soldées à part, sous leur propre titre", () => {
    performance();
    const rangees = within(tableau()).getAllByRole("row").map(texte);
    const titre = rangees.findIndex((r) => /^Plus en portefeuille$/.test(r));
    expect(titre).toBeGreaterThan(rangees.findIndex((r) => /AI\.PA/.test(r)));
    expect(rangees[titre + 1]).toMatch(/ORA\.PA/);
  });

  it("nomme les gains et les pertes d'une ligne qui a connu les deux", () => {
    const perte = { id: "o6", date: "2026-06-02", type: "VENTE", asset: "AI.PA", quantity: 1, price: 90, fees: 0, montantNet: 90, plusValueRealisee: -10.5 };
    performance({ ...BOURSE, operations: [perte, ...BOURSE.operations] });
    expect(texte(rangee("AI.PA"))).toMatch(/\+65,50 €.*gains \+76,00 €.*pertes -10,50 €/);
  });

  it("montre gains et pertes sur petit écran même quand ils s'annulent", () => {
    const vente = (id, plusValueRealisee) => ({ id, date: "2026-06-02", type: "VENTE", asset: "ORA.PA", quantity: 5, price: 10, fees: 0, montantNet: 50, plusValueRealisee });
    performance({ ...BOURSE, positions: [], operations: [vente("g", 60), vente("p", -60)] });
    // Sous 1024 px, le détail vit sous le nom de la ligne, donc dans son en-tête.
    expect(texte(within(rangee("ORA.PA")).getByRole("rowheader"))).toMatch(/Réalisé.*gains \+60,00 €.*pertes -60,00 €/);
  });

  it("n'affiche pas la carte quand il n'y a ni ligne ni ordre", () => {
    performance({ ...BOURSE, positions: [], operations: [] });
    expect(screen.queryByRole("table", { name: /Résultat net par ligne/i })).toBeNull();
  });

  it("se lit année par année, puis après impôt, total compris", () => {
    performance({ ...BOURSE, noms: { "ORA.PA": "Orange" }, peaOuverture: "2015-01-01" });
    expect(texte(rangee("ORA.PA"))).toMatch(/Orange/);

    fireEvent.click(screen.getByRole("button", { name: "Après impôt" }));
    // PEA de plus de cinq ans : 18,6 % de 171 € = 31,81 €.
    expect(texte(within(tableau()).getByRole("row", { name: /^Total/ }))).toMatch(/\+139,19 €/);
    fireEvent.click(screen.getByRole("button", { name: "Après impôt" }));

    fireEvent.click(screen.getByRole("button", { name: "2026" }));
    expect(screen.getByRole("button", { name: "2026" })).toHaveAttribute("aria-pressed", "true");
    // Le latent (87 €) n'appartient pas à l'année : 76 + 18 − 10.
    expect(texte(within(tableau()).getByRole("row", { name: /^Total/ }))).toMatch(/\+84,00 €/);
    expect(within(tableau()).queryByRole("columnheader", { name: "Latent" })).toBeNull();
  });

  it("masque chaque montant en mode discret", () => {
    performance();
    // Tout ce qui reste une fois les montants floutés retirés ne doit plus contenir d'euros.
    const copie = tableau().cloneNode(true);
    expect(copie.querySelectorAll(".ghost-blur").length).toBeGreaterThan(8);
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
