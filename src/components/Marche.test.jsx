import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";

/**
 * Place du fil d'actualité dans la fiche Marché.
 *
 * Les blocs lourds de la fiche (graphique, états financiers, concurrents…)
 * sont remplacés par des bouchons : seul compte ici QUAND le fil est monté.
 */
const fetchCompanyProfile = vi.fn();
vi.mock("../lib/api", async (importOriginal) => ({
  ...(await importOriginal()),
  searchSecurity: vi.fn(async () => []),
  fetchHistory: vi.fn(async () => [{ ok: true, series: [] }]),
  fetchQuotes: vi.fn(async () => [{ ok: false }]),
  fetchCompanyProfile: (...a) => fetchCompanyProfile(...a),
}));

vi.mock("./FilActualite", () => ({ default: ({ symbole }) => <div>Fil d&apos;actualité de {symbole}</div> }));
vi.mock("./FicheFinanciere", () => ({ default: () => null }));
vi.mock("./AnalyseValeur", () => ({ default: () => null }));
vi.mock("./ComparaisonPairs", () => ({ default: () => null }));
vi.mock("./ThermometreMarche", () => ({ default: () => null }));
vi.mock("./IndicesWidget", () => ({ default: () => null }));
vi.mock("./ProChart", () => ({ default: () => null }));

import Marche from "./Marche";

const ouvrir = (symbole) => {
  localStorage.setItem("patrimoine:marcheLastSymbol", JSON.stringify(symbole));
  return render(<Marche watchlist={[]} setWatchlist={() => {}} positions={[]} />);
};

beforeEach(() => {
  localStorage.clear();
  fetchCompanyProfile.mockReset();
});

describe("Marche — fil d'actualité", () => {
  it("l'affiche sous la fiche d'une action", async () => {
    fetchCompanyProfile.mockResolvedValue({ ok: true, name: "VusionGroup", instrumentType: "EQUITY", currency: "EUR" });
    ouvrir("VU.PA");
    expect(await screen.findByText("Fil d'actualité de VU.PA")).toBeInTheDocument();
  });

  it("ne l'affiche jamais pour un ETF, pas même le temps du chargement", async () => {
    // La fiche entreprise se fait attendre : la carte ne doit pas apparaître
    // puis disparaître, l'onglet sauterait.
    let repondre;
    fetchCompanyProfile.mockReturnValue(new Promise((r) => { repondre = r; }));
    ouvrir("CW8.PA");
    await waitFor(() => expect(fetchCompanyProfile).toHaveBeenCalled());
    expect(screen.queryByText(/Fil d'actualité de/)).not.toBeInTheDocument();

    repondre({ ok: true, name: "Amundi MSCI World", instrumentType: "ETF", currency: "EUR" });
    expect(await screen.findAllByText("Amundi MSCI World")).not.toHaveLength(0);
    expect(screen.queryByText(/Fil d'actualité de/)).not.toBeInTheDocument();
  });

  it("le garde quand la fiche entreprise est indisponible : il ne dépend pas de Yahoo", async () => {
    fetchCompanyProfile.mockRejectedValue(new Error("Yahoo indisponible"));
    ouvrir("VU.PA");
    expect(await screen.findByText("Fil d'actualité de VU.PA")).toBeInTheDocument();
  });
});
