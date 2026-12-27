import { Suspense } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import MiseAJourDisponible from "./MiseAJourDisponible";
import { differe } from "./differe";

/**
 * L'appli s'ouvre depuis la page gardée sur l'appareil. Après une mise en
 * ligne, c'est donc l'ancienne qui s'affiche : quelqu'un doit le dire, même
 * quand le service worker, lui, n'a pas changé.
 */
describe("annonce d'une nouvelle version", () => {
  let recharger;
  let reponse;
  let demandes;

  beforeEach(() => {
    demandes = [];
    recharger = vi.fn();
    vi.stubGlobal("location", { ...window.location, reload: recharger });
    document.head.innerHTML = '<meta name="code" content="/assets/code-A.json">';
    const controller = {
      postMessage: (message, ports) => {
        demandes.push(message);
        ports?.[0]?.postMessage(reponse);
      },
    };
    vi.stubGlobal("navigator", {
      ...window.navigator,
      serviceWorker: {
        controller,
        ready: Promise.resolve({ waiting: null, addEventListener: () => {} }),
        addEventListener: () => {},
        removeEventListener: () => {},
      },
    });
  });
  afterEach(() => {
    cleanup(); // avant de rendre son vrai `navigator` au composant
    vi.unstubAllGlobals();
    document.head.innerHTML = "";
  });

  it("propose de recharger quand la page gardée est plus récente que celle qui s'affiche", async () => {
    reponse = true;
    render(<MiseAJourDisponible />);
    fireEvent.click(await screen.findByText("Recharger"));
    expect(demandes[0]).toEqual({ type: "PAGE_PLUS_RECENTE", version: "/assets/code-A.json", relire: false });
    expect(recharger).toHaveBeenCalledTimes(1);
  });

  it("ne dit rien quand la version affichée est la dernière", async () => {
    reponse = false;
    render(<MiseAJourDisponible />);
    await waitFor(() => expect(demandes).toHaveLength(1));
    await new Promise((r) => setTimeout(r, 30));
    expect(screen.queryByText("Recharger")).toBeNull();
  });

  it("« Réessayer » recharge la page quand le code d'un écran a disparu avec l'ancienne version", async () => {
    reponse = true;
    const charger = vi.fn(() => Promise.reject(new Error("404")));
    const Ecran = differe(charger, ({ reessayer }) => <button onClick={reessayer}>Réessayer</button>);
    render(<Suspense fallback={null}><Ecran /></Suspense>);
    fireEvent.click(await screen.findByText("Réessayer"));
    await waitFor(() => expect(recharger).toHaveBeenCalledTimes(1));
    // La mise en ligne peut dater d'après l'ouverture : la page est redemandée.
    expect(demandes.at(-1)).toMatchObject({ relire: true });
    expect(charger).toHaveBeenCalledTimes(1);
  });
});
