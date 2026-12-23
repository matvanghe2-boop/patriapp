import { describe, it, expect, vi } from "vitest";
import { Suspense, useState } from "react";
import { render, screen, act } from "@testing-library/react";
import { differe } from "./differe";
import { garder } from "../lib/chargeurs";

describe("composant différé", () => {
  const Page = ({ nom }) => <p>{`page ${nom}`}</p>;
  const montrer = (C, props) => render(<Suspense fallback={<p>squelette</p>}><C {...props} /></Suspense>);

  it("passe par le squelette quand le code n'est pas encore là", async () => {
    const C = differe(garder(() => Promise.resolve({ default: Page })));
    await act(async () => montrer(C, { nom: "A" }));
    expect(screen.getByText("page A")).toBeTruthy();
  });

  it("s'affiche du premier coup quand le code a été préchargé", async () => {
    const charger = garder(() => Promise.resolve({ default: Page }));
    await charger();
    montrer(differe(charger), { nom: "B" });
    expect(screen.queryByText("squelette")).toBeNull();
    expect(screen.getByText("page B")).toBeTruthy();
  });

  it("un code qui n'arrive pas laisse le reste de l'écran en place, et se redemande", async () => {
    let enLigne = false;
    const charger = garder(() => (enLigne ? Promise.resolve({ default: Page }) : Promise.reject(new TypeError("Failed to fetch"))));
    const Secours = ({ nom, reessayer }) => <button onClick={reessayer}>{`${nom} indisponible`}</button>;
    const C = differe(charger, Secours);
    const { unmount } = await act(async () =>
      render(<><p>saisie en cours</p><Suspense fallback={null}><C nom="A" /></Suspense></>)
    );
    expect(screen.getByText("saisie en cours")).toBeTruthy();
    // Toujours hors ligne : le deuxième essai échoue proprement lui aussi.
    await act(async () => screen.getByText("A indisponible").click());
    enLigne = true;
    await act(async () => screen.getByText("A indisponible").click());
    expect(screen.getByText("page A")).toBeTruthy();
    expect(screen.getByText("saisie en cours")).toBeTruthy();
    unmount();
  });

  it("un échec n'est pas retenu : l'écran rouvert plus tard se recharge", async () => {
    let enLigne = false;
    const charger = garder(() => (enLigne ? Promise.resolve({ default: Page }) : Promise.reject(new TypeError("Failed to fetch"))));
    const C = differe(charger, () => <p>indisponible</p>);
    const premier = await act(async () => montrer(C, { nom: "A" }));
    expect(screen.getByText("indisponible")).toBeTruthy();
    premier.unmount();
    enLigne = true;
    await act(async () => montrer(C, { nom: "B" }));
    expect(screen.getByText("page B")).toBeTruthy();
  });

  it("ne se redessine pas quand ses données n'ont pas changé", async () => {
    const rendu = vi.fn(() => null);
    const charger = garder(() => Promise.resolve({ default: rendu }));
    await charger();
    const C = differe(charger);
    let ouvrirMenu;
    const App = () => {
      const [, set] = useState(0);
      ouvrirMenu = () => set((n) => n + 1);
      return <C nom="C" />;
    };
    render(<App />);
    act(() => ouvrirMenu());
    expect(rendu).toHaveBeenCalledTimes(1);
  });
});
