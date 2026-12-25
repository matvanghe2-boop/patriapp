/** La visite guidée : quatre écrans, dans la démo et nulle part ailleurs. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

vi.setConfig({ testTimeout: 120_000 });
const mode = vi.hoisted(() => ({ demo: false }));
vi.mock("./lib/modeDemo", () => ({ get enDemo() { return mode.demo; }, quitterDemo: () => {} }));
vi.mock("./lib/supabaseClient", () => ({ isSupabaseConfigured: false, supabase: null }));
vi.mock("./lib/AuthContext", () => ({ useAuth: () => ({ user: null, signOut: () => {} }) }));

import App from "./App.jsx";
import { ApparenceProvider } from "./lib/ApparenceContext";
import { PatrimoineProvider } from "./lib/PatrimoineContext";
import { ToastProvider } from "./lib/ToastContext";
import { ConfirmProvider } from "./lib/ConfirmContext";

const monter = () =>
  render(
    <ApparenceProvider>
      <ToastProvider>
        <ConfirmProvider>
          <PatrimoineProvider>
            <App />
          </PatrimoineProvider>
        </ConfirmProvider>
      </ToastProvider>
    </ApparenceProvider>
  );
const delai = { timeout: 60_000 };

beforeEach(() => {
  localStorage.clear();
  window.location.hash = "";
  vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("aucun réseau"); }));
});
afterEach(cleanup);

describe("visite guidée de la démo", () => {
  it("passe par l'accueil, la bourse, la projection et Horizon", async () => {
    mode.demo = true;
    monter();
    const visite = within(await screen.findByRole("region", { name: "Visite guidée" }, delai));
    const etapes = [
      ["L'accueil", /^(#\/dashboard)?$/],
      ["La bourse", /^#\/bourse/],
      ["La projection", /^#\/simulation(\/projection)?$/],
      ["Horizon, dans « Projet »", /^#\/simulation\/projet$/],
    ];
    for (const [i, [titre, adresse]] of etapes.entries()) {
      expect(visite.getByRole("heading").textContent).toBe(titre);
      expect(visite.getByText(`Visite, étape ${i + 1} sur 4`)).toBeInTheDocument();
      expect(window.location.hash).toMatch(adresse);
      fireEvent.click(visite.getByRole("button", { name: i === 3 ? "Terminer" : /Suivant/ }));
    }
    expect(screen.queryByRole("region", { name: "Visite guidée" })).toBeNull();
    // Fermée, elle se rouvre depuis le bandeau de la démo.
    fireEvent.click(screen.getByRole("button", { name: "Visite guidée" }));
    expect(await screen.findByRole("region", { name: "Visite guidée" }, delai)).toBeInTheDocument();
  });

  it("n'existe pas hors de la démo", async () => {
    mode.demo = false;
    monter();
    await waitFor(() => expect(screen.getAllByText("Bienvenue").length).toBeGreaterThan(0), delai);
    expect(screen.queryByRole("region", { name: "Visite guidée" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Visite guidée" })).toBeNull();
  });
});
