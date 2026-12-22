/**
 * Performance en cinq parties.
 *
 * La page empilait quinze cartes : près de dix écrans sur un téléphone. Le
 * risque d'un découpage est de perdre une carte en route, ou de ne plus
 * pouvoir y revenir : c'est ce que ces tests surveillent.
 */
import { describe, it, expect, beforeEach, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";

vi.mock("../../lib/api", async (original) => ({
  ...(await original()),
  fetchHistory: vi.fn(async (symboles) =>
    symboles.map((symbol) => ({
      symbol, ok: true, currency: "EUR", dividends: [],
      series: Array.from({ length: 400 }, (_, i) => ({ date: jour(i - 200), close: 100 + i / 10 })),
    }))
  ),
  fetchTauxChange: vi.fn(async () => []),
}));

import PerformanceTab from "../BoursePerformance";
import { ToastProvider } from "../../lib/ToastContext";

function jour(n) {
  return new Date(Date.UTC(2026, 0, 5 + n)).toISOString().slice(0, 10);
}

const BOURSE = {
  envelope: "PEA", cash_pocket: 100,
  positions: [{ id: "p1", ticker: "AI.PA", name: "Air Liquide", quantity: 6, pru: 100.5, current_price: 115, annual_dividend: 3 }],
  operations: [
    { id: "o5", date: "2026-05-20", type: "DIVIDENDE", asset: "AI.PA", amount: 18, montantNet: 18, fees: 0 },
    { id: "o4", date: "2026-05-04", type: "VENTE", asset: "AI.PA", quantity: 4, price: 120, fees: 2, montantNet: 478, plusValueRealisee: 76 },
    { id: "o1", date: "2026-01-05", type: "ACHAT", asset: "AI.PA", quantity: 10, price: 100, fees: 5, montantNet: 1005 },
  ],
};
// Deux cents jours qui montent, avec une vraie agitation : sans elle, ni
// volatilité ni bêta.
const HISTORIQUE = Array.from({ length: 200 }, (_, i) => ({
  date: jour(i), valeur: 1000 + i * 2 + (i % 5) * 6, capital: 1000,
  sp500: 6000 + i * 5 + (i % 5) * 20, cac40: 8000 + i, msciWorld: 100 + i / 10,
}));

const rien = () => {};
const monter = (props = {}) =>
  render(
    <ToastProvider>
      <PerformanceTab
        bourse={BOURSE} bourseHistory={HISTORIQUE} setBourseHistory={rien} bourseGainAbs={87}
        trackLoading={false} trackError={null} captureSnapshot={rien}
        hasEnoughHistory hasEnoughBase100 perfRange="MAX" setPerfRange={rien}
        selectedBenchmarks={["^GSPC", "^FCHI"]} setSelectedBenchmarks={rien}
        apercuRecalcul={null} recalculEnCours={false}
        onPreparerRecalcul={rien} onValiderRecalcul={rien} onAnnulerRecalcul={rien}
        {...props}
      />
    </ToastProvider>
  );

const barre = () => screen.getByRole("tablist", { name: "Parties de Performance" });
const ouvrir = (nom) => fireEvent.click(within(barre()).getByRole("tab", { name: nom }));
const texte = (el) => el.textContent.replace(/[\u00a0\u202f]/g, " ").replace(/\u2212/g, "-");

/** Ce que chaque partie contient — donc tout ce que la page montrait avant. */
const CONTENU = {
  Essentiel: [/^Performance depuis le début/, "Résultat net par ligne", "Corriger l'historique"],
  Comparer: ["Face aux indices", /même argent/i, "Rendements mois par mois"],
  Risque: ["Ton risque face au marché", "Meilleurs et pires moments"],
  Dividendes: ["Dividendes", "Encaissé par action"],
  "Mes choix": ["Mes ventes, avec le recul", "Qualité de mes achats", "Rendement annuel par ligne", "Le vrai coût de tes frais"],
};

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, "", "#/bourse/performance");
});

describe("Performance en parties", () => {
  it("range chaque carte dans une partie, et n'en affiche qu'une à la fois", async () => {
    monter();
    expect(within(barre()).getAllByRole("tab").map((t) => t.textContent)).toEqual(Object.keys(CONTENU));

    for (const [partie, cartes] of Object.entries(CONTENU)) {
      ouvrir(partie);
      const panneau = screen.getByRole("tabpanel", { name: partie });
      for (const c of cartes) expect((await within(panneau).findAllByText(c)).length).toBeGreaterThan(0);
      const absentes = Object.entries(CONTENU).filter(([p]) => p !== partie).map(([, c]) => c[1]);
      for (const c of absentes) expect(within(panneau).queryByText(c)).toBeNull();
    }
  });

  it("garde la partie dans l'adresse, et retombe sur l'Essentiel si elle est inconnue", () => {
    const { unmount } = monter();
    ouvrir("Risque");
    expect(window.location.hash).toBe("#/bourse/performance/risque");
    unmount();

    monter();
    expect(within(barre()).getByRole("tab", { selected: true })).toHaveTextContent("Risque");
    ouvrir("Essentiel");
    expect(window.location.hash).toBe("#/bourse/performance");
    window.history.replaceState(null, "", "#/bourse/performance/nimporte");
    fireEvent(window, new Event("hashchange"));
    expect(within(barre()).getByRole("tab", { selected: true })).toHaveTextContent("Essentiel");
  });

  it("donne le chiffre d'abord, l'explication au clic", () => {
    monter();
    ouvrir("Risque");
    const mesure = screen.getByRole("button", { name: /Pire baisse/ });
    expect(texte(mesure)).toMatch(/-\d+,\d+ ?%/);
    expect(screen.queryByText(/Max drawdown/)).toBeNull();
    fireEvent.click(mesure);
    expect(screen.getByText(/Max drawdown/)).toBeInTheDocument();
  });

  it("chaque période porte sa performance, et la période choisie fait le grand chiffre", () => {
    const { unmount } = monter({ perfRange: "MAX" });
    const periodes = screen.getByRole("group", { name: "Période du suivi" });
    expect(within(periodes).getAllByRole("button")).toHaveLength(6);
    const tout = texte(screen.getByTestId("performance-periode"));
    unmount();
    monter({ perfRange: "1M" });
    expect(screen.getByText(/^Performance sur 1 mois/)).toBeInTheDocument();
    expect(texte(screen.getByTestId("performance-periode"))).not.toBe(tout);
  });

  it("sans historique, dit comment démarrer et montre quand même les lignes", () => {
    monter({ bourseHistory: [], hasEnoughHistory: false, hasEnoughBase100: false });
    expect(screen.getByRole("button", { name: "Actualiser le suivi" })).toBeInTheDocument();
    expect(screen.getByText("Résultat net par ligne")).toBeInTheDocument();
    for (const partie of Object.keys(CONTENU)) {
      ouvrir(partie);
      expect(screen.getByRole("tabpanel", { name: partie }).textContent).not.toBe("");
    }
  });

  it("un recalcul en attente de validation reste visible", () => {
    monter({ apercuRecalcul: [{ date: "2026-02-02", avant: 900, apres: 1000, ecart: 100 }] });
    expect(screen.getByRole("button", { name: "Appliquer ces corrections" })).toBeInTheDocument();
  });

  it("floute tous les euros en mode discret, dans chaque partie", async () => {
    monter();
    for (const partie of Object.keys(CONTENU)) {
      ouvrir(partie);
      const panneau = screen.getByRole("tabpanel", { name: partie });
      await within(panneau).findAllByText(CONTENU[partie].at(-1));
      within(panneau).queryAllByRole("button", { expanded: false }).forEach((b) => fireEvent.click(b));
      const copie = panneau.cloneNode(true);
      copie.querySelectorAll(".ghost-blur").forEach((m) => m.remove());
      // Un cours est public, un montant à soi ne l'est pas.
      const restes = (texte(copie).match(/[\d ,]+ €/g) || []).filter((m) => !/^ ?(100|120|1\d\d),\d\d €$/.test(m));
      expect({ partie, restes }).toEqual({ partie, restes: [] });
    }
  });
});
