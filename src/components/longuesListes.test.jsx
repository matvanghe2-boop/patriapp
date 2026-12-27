/**
 * Les longues listes : un premier lot, puis la suite en descendant.
 *
 * Une année d'opérations faisait dix mille éléments, dessinés d'un coup pour en
 * montrer dix. Rien ne doit devenir hors d'atteinte, ni se replier tout seul.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import OperationsCompte from "./OperationsCompte";
import OperationList from "./OperationList";
import FriseUnifiee from "./FriseUnifiee";

vi.mock("../lib/supabaseClient", () => ({ isSupabaseConfigured: false, supabase: null }));

const jour = (n) => new Date(Date.UTC(2026, 0, 1 + n)).toISOString().slice(0, 10);
let guetteurs;
/** La fin de la liste approche de l'écran. */
const descendre = () => act(async () => [...guetteurs].forEach((g) => g.voir()));

beforeEach(() => {
  guetteurs = new Set();
  vi.stubGlobal("IntersectionObserver", class {
    constructor(rappel) { this.voir = () => rappel([{ isIntersecting: true }]); }
    observe() { guetteurs.add(this); }
    disconnect() { guetteurs.delete(this); }
    unobserve() { guetteurs.delete(this); }
  });
});
afterEach(() => vi.unstubAllGlobals());

const COMPTE = Array.from({ length: 200 }, (_, i) => ({
  id: `c${i}`, date: jour(i), dateValeur: jour(i), ordre: i, montant: -100 - i, categorie: "courses", famille: i % 2 ? "depense" : "revenu",
  libelle: `ACHAT ${i}`, analyse: { titre: `Marchand ${i}`, type: "carte", cle: `m${i}` },
}));
const compte = (props = {}) => (
  <OperationsCompte operations={COMPTE} soldes={new Map()} nbParCle={new Map()} periode="2026" onClasser={() => {}} onMettreAPart={() => {}} {...props} />
);
const lignes = () => screen.getAllByText(/^Marchand \d+$/).length;

describe("opérations du compte", () => {
  it("montre un mois, puis tout en descendant", async () => {
    render(compte());
    const debut = lignes();
    expect(debut).toBeLessThan(40);
    expect(screen.getByText("Marchand 199")).toBeInTheDocument();
    for (let i = 0; i < 40 && guetteurs.size; i++) await descendre();
    expect(lignes()).toBe(200);
    expect(screen.queryByRole("button", { name: /jours plus anciens/ })).toBeNull();
  });

  it("au clavier ou au lecteur d'écran, un bouton donne la suite", async () => {
    render(compte());
    const avant = lignes();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: /jours plus anciens/ })));
    expect(lignes()).toBeGreaterThan(avant);
  });

  it("la recherche porte sur toute la période, pas seulement sur ce qui est affiché", async () => {
    render(compte());
    expect(screen.queryByText("Marchand 3")).toBeNull();
    await act(async () => fireEvent.change(screen.getByRole("searchbox"), { target: { value: "marchand 3" } }));
    expect(screen.getByText("Marchand 3")).toBeInTheDocument();
  });

  it("classer une opération ne replie pas la liste ; changer de période, si", async () => {
    const { rerender } = render(compte());
    await descendre();
    const ouvertes = lignes();
    rerender(compte({ operations: COMPTE.map((o) => ({ ...o })) }));
    expect(lignes()).toBe(ouvertes);
    rerender(compte({ periode: "2025" }));
    expect(lignes()).toBeLessThan(ouvertes);
  });

  it("sans détection de l'écran, tout est affiché", () => {
    vi.stubGlobal("IntersectionObserver", undefined);
    render(compte());
    expect(lignes()).toBe(200);
  });
});

const ORDRES = Array.from({ length: 200 }, (_, i) => ({ id: `o${i}`, date: jour(i), type: "ACHAT", asset: `T${i}`, quantity: 1, price: 10, fees: 0, montantNet: 10 }));

describe("journal des opérations", () => {
  it("montre les dernières, puis toutes en descendant", async () => {
    render(<OperationList operations={ORDRES} />);
    const rangs = () => within(screen.getByRole("table")).getAllByRole("row").length - 1;
    expect(rangs()).toBeLessThan(60);
    for (let i = 0; i < 40 && guetteurs.size; i++) await descendre();
    expect(rangs()).toBe(200);
  });

  it("la frise dépliée suit la même règle, et se replie toujours", async () => {
    render(<FriseUnifiee operations={ORDRES} />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: /170 événements plus anciens/ })));
    const evenements = () => screen.getAllByRole("listitem").length;
    expect(evenements()).toBeGreaterThan(30);
    expect(evenements()).toBeLessThan(100);
    for (let i = 0; i < 40 && guetteurs.size; i++) await descendre();
    expect(evenements()).toBe(200);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Réduire" })));
    expect(evenements()).toBe(30);
  });
});
