import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, act } from "@testing-library/react";
import Simulation from "./Simulation";

/** L'onglet le plus lent : le haut de l'écran d'abord, le graphique et la suite ensuite. */
describe("projection par tranches", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    delete window.requestIdleCallback;
    window.location.hash = "";
  });

  it("montre les réglages et le résultat d'abord, puis tout le reste", async () => {
    vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
    const libres = [];
    window.requestIdleCallback = (f) => libres.push(f);
    window.location.hash = "#/simulation";
    const sim = { years: 10, livrets: { capital: 5000, rate: 2, monthly: 100 }, bourse: { capital: 8000, rate: 5, monthly: 200 } };
    render(
      <Simulation
        sim={sim} setSim={() => {}} livretsTotal={5000} livretsAvgRate={2} bourseTotal={8000}
        simScenarios={[]} setSimScenarios={() => {}} patrimoineNet={13000}
      />
    );
    expect(screen.getByText("Durée de la projection")).toBeTruthy();
    expect(screen.getByText("Poche Bourse (PEA)")).toBeTruthy();
    expect(screen.queryByText(/Trajectoire du patrimoine/)).toBeNull();
    while (libres.length) await act(async () => libres.shift()());
    expect(screen.getByText(/Trajectoire du patrimoine/)).toBeTruthy();
    expect(screen.getByText(/Simulation inverse/)).toBeTruthy();
  });
});
