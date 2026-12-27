/** Masquer les montants change une classe de la page : l'onglet ouvert ne doit pas se redessiner. */
import { expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

vi.setConfig({ testTimeout: 60_000 });
vi.mock("./lib/supabaseClient", () => ({ isSupabaseConfigured: false, supabase: null }));
const temoin = vi.hoisted(() => ({ rendus: 0 }));
vi.mock("./components/Dashboard", () => ({
  default: function Onglet() {
    temoin.rendus += 1;
    return <p>Contenu témoin</p>;
  },
}));

import App from "./App.jsx";
import { ApparenceProvider } from "./lib/ApparenceContext";
import { AuthProvider } from "./lib/AuthContext";
import { PatrimoineProvider } from "./lib/PatrimoineContext";
import { ToastProvider } from "./lib/ToastContext";
import { ConfirmProvider } from "./lib/ConfirmContext";

it("l'œil masque puis rend les montants sans redessiner l'onglet", async () => {
  render(
    <ApparenceProvider>
      <AuthProvider>
        <ToastProvider>
          <ConfirmProvider>
            <PatrimoineProvider>
              <App />
            </PatrimoineProvider>
          </ConfirmProvider>
        </ToastProvider>
      </AuthProvider>
    </ApparenceProvider>
  );
  await screen.findByText("Contenu témoin", {}, { timeout: 30_000 });
  const oeil = () => screen.getAllByRole("button", { name: /^(Masquer|Afficher) les montants/ })[0];
  const avant = temoin.rendus;
  expect(avant).toBeGreaterThan(0);
  fireEvent.click(oeil());
  expect(oeil()).toHaveAttribute("aria-pressed", "true");
  expect(document.body).toHaveClass("ghost-mode");
  fireEvent.click(oeil());
  expect(oeil()).toHaveAttribute("aria-pressed", "false");
  expect(temoin.rendus).toBe(avant);
});
