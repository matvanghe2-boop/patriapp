import { Profiler } from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, act } from "@testing-library/react";

const { rendus } = vi.hoisted(() => ({ rendus: { fiche: 0 } }));
vi.mock("../lib/api", async (importOriginal) => ({
  ...(await importOriginal()),
  searchSecurity: vi.fn(async () => []),
  fetchHistory: vi.fn(async () => [{ ok: true, series: [] }]),
  fetchQuotes: vi.fn(async () => [{ ok: false }]),
  fetchCompanyProfile: vi.fn(async () => ({ ok: true, name: "Titre Test", instrumentType: "EQUITY", currency: "EUR", currentPrice: 10, previousClose: 9 })),
}));
// Un bouchon qui compte : il se redessine chaque fois que l'écran se redessine.
vi.mock("./FicheFinanciere", () => ({ default: () => { rendus.fiche++; return null; } }));
for (const nom of ["FilActualite", "AnalyseValeur", "ComparaisonPairs", "ThermometreMarche", "IndicesWidget", "ProChart", "FilGlobal"]) {
  vi.doMock(`./${nom}`, () => ({ default: () => null }));
}

import Anciennete, { anciennete } from "./Anciennete";

afterEach(() => {
  vi.useRealTimers();
  localStorage.clear();
});

describe("ancienneté", () => {
  it("se lit en minutes puis en heures, jamais dans le futur", () => {
    expect(anciennete(1000, 0)).toBe("à l'instant");
    expect(anciennete(0, 59_000)).toBe("à l'instant");
    expect(anciennete(0, 120_000)).toBe("il y a 2 min");
    expect(anciennete(0, 3 * 3_600_000)).toBe("il y a 3 h");
  });

  it("avance toute seule, sans redessiner ce qui l'entoure", () => {
    vi.useFakeTimers();
    let parent = 0;
    const Parent = () => {
      parent++;
      return <p>Actualisé <Anciennete instant={Date.now()} /></p>;
    };
    render(<Parent />);
    expect(screen.getByText(/à l'instant/)).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(120_000));
    expect(screen.getByText(/il y a 2 min/)).toBeInTheDocument();
    expect(parent).toBe(1);
  });
});

describe("Marché", () => {
  it("ne se redessine plus toutes les 30 secondes", async () => {
    vi.useFakeTimers();
    localStorage.setItem("patrimoine:marcheLastSymbol", JSON.stringify("AB.PA"));
    const { default: Marche } = await import("./Marche");
    let passages = 0;
    render(
      <Profiler id="marche" onRender={() => passages++}>
        <Marche watchlist={[]} setWatchlist={() => {}} positions={[]} />
      </Profiler>
    );
    await act(async () => void (await vi.advanceTimersByTimeAsync(1000)));
    expect(rendus.fiche).toBeGreaterThan(0);
    const avant = { fiche: rendus.fiche, passages };
    await act(async () => void (await vi.advanceTimersByTimeAsync(31_000)));
    expect(rendus.fiche).toBe(avant.fiche);
    // Un passage est permis : celui du petit texte.
    expect(passages - avant.passages).toBeLessThanOrEqual(1);
  });
});
