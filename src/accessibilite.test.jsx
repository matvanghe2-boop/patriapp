import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, within, fireEvent } from "@testing-library/react";
import axe from "axe-core";

/**
 * Contrôle d'accessibilité automatique de chaque onglet (axe-core).
 *
 * Beaucoup de corrections d'accessibilité ont été faites à la main —
 * étiquettes reliées aux champs, rôles des onglets, boutons nommés. Rien ne
 * les empêchait de régresser en silence. Ce test monte chaque onglet et
 * échoue sur toute violation de niveau « sérieux » ou « critique ».
 *
 * LIMITE ASSUMÉE : jsdom ne calcule pas les couleurs rendues, le contraste
 * (`color-contrast`) ne peut donc pas être vérifié ici. Il demanderait un vrai
 * navigateur.
 */

vi.setConfig({ testTimeout: 120_000, hookTimeout: 120_000 });

vi.mock("./lib/supabaseClient", () => ({ isSupabaseConfigured: false, supabase: null }));

import App from "./App.jsx";
import { AuthProvider } from "./lib/AuthContext";
import { PatrimoineProvider, DEMO_DATASET } from "./lib/PatrimoineContext";
import { ToastProvider } from "./lib/ToastContext";
import { ConfirmProvider } from "./lib/ConfirmContext";

const ONGLETS = [
  ["dashboard", /dashboard/i],
  ["compte", /compte/i],
  ["livrets", /livrets/i],
  ["bourse", /bourse|portefeuille/i],
  ["simulation", /simulation|projection/i],
  ["strategie", /stratégie/i],
  ["abonnements", /abonnements/i],
];

async function violations(conteneur) {
  const resultat = await axe.run(conteneur, {
    rules: {
      // Voir la limite ci-dessus.
      "color-contrast": { enabled: false },
    },
    resultTypes: ["violations"],
  });
  return resultat.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id} (${v.impact}) : ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
}

beforeEach(() => {
  localStorage.clear();
  // L'application démarre en mode local, sans l'écran d'accueil de la synchro.
  localStorage.setItem("patrimoine:modeLocal", "true");
});

function monter() {
  return render(
    <AuthProvider>
      <ToastProvider>
        <ConfirmProvider>
          <PatrimoineProvider>
            <App />
          </PatrimoineProvider>
        </ConfirmProvider>
      </ToastProvider>
    </AuthProvider>
  );
}

// Deux passages : l'application vide (premier écran d'un nouvel arrivant) et
// le jeu d'exemple, qui fait apparaître tableaux, listes et formulaires.
for (const [cas, preparer] of [
  ["vide", () => {}],
  [
    "avec le jeu d'exemple",
    () => {
      for (const [cle, valeur] of Object.entries(DEMO_DATASET)) {
        localStorage.setItem(`patrimoine:${cle}`, JSON.stringify(valeur));
      }
    },
  ],
]) {
  describe(`accessibilité des onglets — ${cas}`, () => {
    for (const [onglet, titre] of ONGLETS) {
      it(`« ${onglet} » ne présente aucune violation sérieuse`, async () => {
        preparer();
        window.location.hash = `#/${onglet}`;
        const { container } = monter();
        await screen.findByRole("heading", { level: 1, name: titre }, { timeout: 60_000 });
        expect(await violations(container)).toEqual([]);
      });
    }
  });
}

/**
 * Le sous-onglet Performance n'était jamais monté par les contrôles ci-dessus,
 * et ses boutons avaient dérivé : une croix sans nom par point d'historique,
 * et des choix de période et d'indices dont seul la couleur disait l'état.
 */
describe("accessibilité de Performance", () => {
  it("nomme chaque bouton et dit lequel est choisi", async () => {
    for (const [cle, valeur] of Object.entries(DEMO_DATASET)) {
      localStorage.setItem(`patrimoine:${cle}`, JSON.stringify(valeur));
    }
    const historique = Array.from({ length: 40 }, (_, i) => ({
      date: new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10),
      valeur: 10000 + i * 50, capital: 10000, cac40: 8000 + i, sp500: 6000 + i, msciWorld: 100 + i,
    }));
    localStorage.setItem("patrimoine:bourseHistory", JSON.stringify(historique));
    window.location.hash = "#/bourse/performance";
    const { container } = monter();

    const periodes = await screen.findByRole("group", { name: "Période du suivi" }, { timeout: 60_000 });
    const choisies = () => within(periodes).getAllByRole("button", { pressed: true });
    expect(choisies()).toHaveLength(1);
    const autre = within(periodes).getAllByRole("button", { pressed: false })[0];
    fireEvent.click(autre);
    expect(choisies()).toEqual([autre]);

    fireEvent.click(screen.getByRole("button", { name: /Corriger l'historique/ }));
    expect(within(container).getByRole("button", { name: "Supprimer le point du 01/11/26", hidden: true })).toBeInTheDocument();

    // Chaque partie, tout déplié : axe ignore ce qui est caché.
    const parties = screen.getByRole("tablist", { name: "Parties de Performance" });
    for (const partie of within(parties).getAllByRole("tab")) {
      fireEvent.click(partie);
      const panneau = screen.getByRole("tabpanel", { name: partie.textContent });
      within(panneau).queryAllByRole("button", { expanded: false }).forEach((b) => fireEvent.click(b));
      container.querySelectorAll("details").forEach((d) => { d.open = true; });
      expect(await violations(container)).toEqual([]);
      if (partie.textContent === "Comparer") {
        const indices = screen.getByRole("group", { name: "Indices comparés" });
        expect(within(indices).getAllByRole("button", { pressed: false }).length).toBeGreaterThan(0);
      }
    }
  });
});
