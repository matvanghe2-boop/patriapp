import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

vi.mock("./graphes", () => ({ GrapheVad: ({ points }) => <div data-testid="graphe">{points.length}</div> }));
import PositionsVendeuses, { CarteVad } from "./PositionsVendeuses";

const jour = (recul) => new Date(Date.now() - recul * 86_400_000).toISOString().slice(0, 10);
const ok = (paliers, positions = []) => ({
  etat: "ok",
  totalPct: positions.reduce((s, p) => s + p.pct, 0),
  positions,
  historique: { paliers },
});

describe("PositionsVendeuses", () => {
  it("dit le total du jour, trace un an et change de période", () => {
    render(<PositionsVendeuses donnees={ok([[jour(1826), 0, 0], [jour(40), 2.4, 2], [jour(10), 1.9, 1]], [{ detenteur: "Fonds A", pct: 1.9, depuis: jour(40) }])} />);
    expect(screen.getByText(/1 fonds parie sur la baisse : 1,90 % du capital vendu à découvert/)).toBeInTheDocument();
    expect(screen.getByTestId("graphe")).toHaveTextContent("366");
    expect(screen.getByText(/Plus haut sur 1 an : 2,40 %/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "5 ans" }));
    expect(screen.getByTestId("graphe")).toHaveTextContent("1826");
    expect(screen.getByText("Déclarées à ce jour :")).toBeInTheDocument();
  });

  it("plus aucun vendeur aujourd'hui : la courbe reste, et la date de sortie est dite", () => {
    render(<PositionsVendeuses donnees={ok([[jour(1826), 0, 0], [jour(200), 0.7, 1], [jour(100), 0, 0]])} />);
    expect(screen.getByText(/Aucun fonds ne déclare plus de position/)).toBeInTheDocument();
    expect(screen.getByTestId("graphe")).toBeInTheDocument();
  });

  it("s'ouvre sur la plus courte période où il y a eu des vendeurs", () => {
    render(<PositionsVendeuses donnees={ok([[jour(1826), 0, 0], [jour(1700), 0.6, 1], [jour(1600), 0, 0]])} />);
    expect(screen.getByRole("button", { name: "5 ans" })).toHaveAttribute("aria-pressed", "true");
    // Une période sans aucun vendeur : la phrase, jamais un graphique vide.
    fireEvent.click(screen.getByRole("button", { name: "1 an" }));
    expect(screen.getByText("Aucune position déclarée sur 1 an.")).toBeInTheDocument();
    expect(screen.queryByTestId("graphe")).toBeNull();
  });

  it("jamais de vendeur : une phrase, pas une courbe plate", () => {
    render(<PositionsVendeuses donnees={ok([[jour(1826), 0, 0]])} />);
    expect(screen.getByText(/Aucun fonds n'a déclaré/)).toBeInTheDocument();
    expect(screen.queryByTestId("graphe")).toBeNull();
  });

  it("une panne ne passe pas pour une absence de vendeur", () => {
    render(<PositionsVendeuses donnees={{ etat: "panne", raison: "HTTP 503" }} />);
    expect(screen.getByText(/pas répondu \(HTTP 503\).*pas une absence/)).toBeInTheDocument();
  });

  it("hors de l'AMF, une ligne le dit sans carte vide", () => {
    render(<CarteVad symbole="AAPL" />);
    expect(screen.getByText(/relève d'un autre régulateur/)).toBeInTheDocument();
    expect(screen.queryByText("Positions vendeuses (VAD)")).toBeNull();
  });
});
