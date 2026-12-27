/**
 * L'en-tête du téléphone tient sur une rangée : recherche, alertes, œil.
 *
 * Il y avait douze icônes sur deux rangées avant le premier chiffre. Les
 * autres commandes ne sont plus que dans la feuille « Plus » : ce test refuse
 * qu'une commande de la barre latérale ou de l'en-tête n'y soit pas.
 *
 * jsdom n'applique pas Tailwind : « absent du téléphone » se lit dans les
 * classes, comme le fait le navigateur (`hidden md:…`).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";

vi.setConfig({ testTimeout: 120_000 });
vi.mock("./lib/supabaseClient", () => ({ isSupabaseConfigured: false, supabase: null }));
const temoin = vi.hoisted(() => ({
  sync: { status: "idle", pending: 0, failed: 0, lastSyncedAt: null, lastError: null },
  deconnecte: 0,
}));
vi.mock("./lib/AuthContext", () => ({
  useAuth: () => ({ user: { email: "demo@exemple.fr" }, signOut: () => void (temoin.deconnecte += 1) }),
}));
vi.mock("./lib/storage", async (original) => ({ ...(await original()), useSyncStatus: () => temoin.sync }));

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

/** Vu à 375 px : aucun parent `hidden`, et rien d'inerte (le résumé au repos). */
const surTelephone = (el) => {
  for (let n = el; n && n !== document.body; n = n.parentElement) {
    if (n.classList.contains("hidden") || n.hasAttribute("inert")) return false;
  }
  return true;
};
const nom = (el) => el.getAttribute("aria-label") || el.closest("label")?.textContent.trim() || el.textContent.trim();

/** Chaque commande de l'ordinateur, et son nom dans « Plus ». */
const DANS_PLUS = [
  [/^Exporter mes données/, "Exporter une sauvegarde"],
  [/^Importer une sauvegarde/, "Importer une sauvegarde"],
  [/^Apparence/, "Apparence"],
  [/^Chiffrement/, "Chiffrement"],
  [/^Mode présentation/, "Mode présentation"],
  [/^Rétrospective/, "Rétrospective annuelle"],
  [/^Réinitialiser/, "Réinitialiser toutes les données"],
  [/^Poser une question/, "Poser une question à mes données"],
  [/^Notion du jour/, "Notion du jour"],
  [/^Synchronisation/, /^Synchronisation active/],
  [/^Se déconnecter/, /^Se déconnecter/],
];
const GARDEES = [/^Rechercher/, /^Notifications|alerte/i, /^Masquer les montants/];

beforeEach(() => {
  localStorage.clear();
  window.location.hash = "";
  temoin.sync = { ...temoin.sync, status: "idle", failed: 0 };
});

const commandes = () => {
  const lateral = document.querySelector("aside");
  const enTete = document.querySelector("main .sticky");
  return [...lateral.querySelectorAll("button, input[type=file]"), ...enTete.querySelectorAll("button")].filter(
    (el) => !el.closest("nav")
  );
};

describe("en-tête du téléphone", () => {
  it("n'a que la recherche, les alertes et l'œil", () => {
    monter();
    const visibles = commandes().filter(surTelephone).map(nom);
    expect(visibles).toHaveLength(3);
    GARDEES.forEach((motif, i) => expect(visibles[i]).toMatch(motif));
  });

  it("« Plus » contient toutes les autres commandes", async () => {
    monter();
    const cachees = commandes().filter((el) => !surTelephone(el) && !el.closest("[inert]")).map(nom);
    fireEvent.click(screen.getByRole("button", { name: /^Plus/ }));
    const feuille = await screen.findByRole("dialog", { name: "Plus" });
    for (const commande of cachees) {
      if (GARDEES.some((motif) => motif.test(commande))) continue;
      const attendu = DANS_PLUS.find(([motif]) => motif.test(commande));
      expect(attendu, `« ${commande} » n'est ni gardée ni dans « Plus »`).toBeTruthy();
      expect(within(feuille).getByRole("button", { name: attendu[1] })).toBeInTheDocument();
    }
    fireEvent.click(within(feuille).getByRole("button", { name: /^Se déconnecter/ }));
    expect(temoin.deconnecte).toBe(1);
  });

  it("« Plus » ouvre bien la notion du jour et le choix d'un fichier", async () => {
    monter();
    const fichier = vi.spyOn(document.querySelector('aside input[type="file"]'), "click");
    fireEvent.click(screen.getByRole("button", { name: /^Plus/ }));
    fireEvent.click(within(await screen.findByRole("dialog", { name: "Plus" })).getByRole("button", { name: "Importer une sauvegarde" }));
    expect(fichier).toHaveBeenCalledOnce();

    fireEvent.click(screen.getByRole("button", { name: /^Plus/ }));
    fireEvent.click(within(await screen.findByRole("dialog", { name: "Plus" })).getByRole("button", { name: "Notion du jour" }));
    await waitFor(() => expect(screen.getByRole("dialog", { name: "Notion du jour" })).toBeInTheDocument(), { timeout: 20_000 });
  });

  it("l'œil masque dès l'appui, fenêtres comprises, d'une seule classe", () => {
    const { container } = monter();
    const oeil = () => screen.getAllByRole("button", { name: /^(Masquer|Afficher) les montants/ })[0];
    // Le masquage n'attend aucun rendu : on regarde avant que React ait repris la main.
    const pendantLAppui = [];
    const noter = () => pendantLAppui.push(document.body.classList.contains("ghost-mode"));
    window.addEventListener("click", noter);
    fireEvent.click(oeil());
    expect(pendantLAppui).toEqual([true]);
    // Sur <body>, il couvre aussi les fenêtres ; en double, tout le style se recalculait deux fois.
    expect(container.querySelector(".ghost-mode")).toBeNull();
    expect(oeil()).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(oeil());
    window.removeEventListener("click", noter);
    expect(pendantLAppui).toEqual([true, false]);
    expect(oeil()).toHaveAttribute("aria-pressed", "false");
    // Le total de l'en-tête se floute avec le reste, pas un rendu plus tard.
    expect(document.querySelector("main .sticky .ghost-blur")).not.toBeNull();
  });

  it("un échec de synchronisation reste visible dans la rangée", () => {
    temoin.sync = { ...temoin.sync, status: "error", failed: 2 };
    monter();
    expect(commandes().filter(surTelephone).map(nom).some((n) => /^Échec de synchronisation/.test(n))).toBe(true);
  });
});
