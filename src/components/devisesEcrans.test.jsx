/**
 * Une ligne en dollars, écran par écran (audit du 2026-12-22).
 *
 * Règle : un MONTANT (valeur, plus-value, dividende, variation) se lit en
 * euros ; un COURS et un PRU se lisent dans la devise de cotation. Plusieurs
 * écrans multipliaient encore des dollars par une quantité et écrivaient « € ».
 *
 * La ligne : 10 titres, PRU 100 USD, cours 110 USD, à 0,90 € le dollar.
 *   valeur 990 € · latent +90 € · dividende 18 €/an · séance +18 €.
 */
import { useState as useStateReact } from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, within, waitFor } from "@testing-library/react";

vi.mock("../lib/api", async (original) => ({
  ...(await original()),
  fetchHistory: vi.fn(async (symboles) => symboles.map((s) => ({ symbol: s, ok: false, series: [] }))),
  fetchQuotes: vi.fn(async () => []),
  fetchTauxChange: vi.fn(async () => []),
  fetchScreen: vi.fn(async () => []),
}));

import * as api from "../lib/api";
import CartesPositions, { meilleureLigne } from "./CartesPositions";
import OrderSimulator from "./OrderSimulator";
import FicheLigne from "./FicheLigne";
import AssetStats from "./AssetStats";
import MesDecisions from "./MesDecisions";
import { DailyVariation } from "./TableauPositionsOutils";
import { construireNotion, indexNotion, NOTIONS } from "../lib/notionDuJour";
import { useSuiviBourse } from "../lib/useSuiviBourse";
import { ToastProvider } from "../lib/ToastContext";
import { valeurPosition } from "../lib/finance";

const DOLLAR = {
  id: "nv", ticker: "NVDA", name: "Nvidia", type: "Action", currency: "USD", fxRate: 0.9,
  quantity: 10, pru: 100, current_price: 110, previousClose: 108, annual_dividend: 2, dividendeSource: "auto",
};
const EURO = { id: "ai", ticker: "AI.PA", name: "Air Liquide", type: "Action", currency: "EUR", quantity: 10, pru: 100, current_price: 104 };
const JOUR = { NVDA: { changeAbs: 2, changePct: 1.85 } };
const texte = (n) => n.textContent.replace(/[\u00a0\u202f]/g, " ");

beforeEach(() => localStorage.clear());

describe("une ligne en dollars", () => {
  it("cartes : latent, séance et dividende en euros", () => {
    const { container } = render(<CartesPositions positions={[DOLLAR]} total={990} dailyData={JOUR} />);
    const t = texte(container);
    expect(t).toContain("990 €");
    expect(t).toContain("+90 € (+10,0 %)");
    expect(t).toMatch(/\+18 €/);
    expect(t).toMatch(/18 € par an/);
  });

  it("cartes : la meilleure ligne se juge sur le gain réel, pas sur le taux de change", () => {
    // +10 % en dollars contre +4 % en euros. Sans conversion du prix de
    // revient, la ligne en dollars paraissait en perte de 1 %.
    expect(meilleureLigne([EURO, DOLLAR])).toBe("nv");
  });

  it("tableau : la variation du jour en euros", () => {
    const { container } = render(<DailyVariation position={DOLLAR} dailyData={JOUR} />);
    expect(texte(container)).toContain("+18,00 €");
  });

  it("simulateur d'ordre : poids, montant et gain en euros", () => {
    // 990 € de titres et 990 € de liquidités : la ligne pèse 50 %, et tout
    // vendre (cible 0 %) rapporte 990 € dont 90 € de gain.
    const { container } = render(<OrderSimulator positions={[DOLLAR]} cashPocket={990} />);
    fireEvent.change(screen.getByLabelText("Poids cible (%)"), { target: { value: "0" } });
    const t = texte(container);
    expect(t).toContain("50,0 %");
    expect(t).toContain("990,00 €");
    expect(t).toContain("90,00 €");
  });

  it("fiche de la ligne : cours, PRU et dividende par action en dollars", async () => {
    render(<FicheLigne position={DOLLAR} bourse={{ envelope: "CTO", positions: [DOLLAR], operations: [] }} onClose={() => {}} />);
    const t = texte(screen.getByRole("dialog"));
    expect(t).toContain("110,00 USD");
    expect(t).toContain("100,00 USD");
    expect(t).toContain("2,00 USD par action");
    expect(t).toContain("90 € (+10,0 %)");
    await waitFor(() => expect(api.fetchHistory).toHaveBeenCalled());
  });

  it("bilan : le PRU porte sa devise", () => {
    render(<AssetStats bourse={{ operations: [], positions: [DOLLAR] }} />);
    fireEvent.click(screen.getByRole("button", { name: /NVDA/ }));
    const bloc = screen.getByText("PRU").parentElement;
    expect(texte(bloc)).toContain("100,00 USD");
  });

  it("notion du jour : prix en dollars", () => {
    const notion = (id) =>
      construireNotion({
        aujourdhui: "2026-10-26",
        decalage: NOTIONS.findIndex((n) => n.id === id) - indexNotion("2026-10-26"),
        bourse: { envelope: "CTO", positions: [DOLLAR] },
      }).exemple.replace(/[\u00a0\u202f]/g, " ");
    expect(notion("pru")).toMatch(/PRU de 100,00 USD.*cours de 110,00 USD.*plus-value de 10,00 USD/);
    expect(notion("rendement-dividende")).toMatch(/verse 2,00 USD par action.*cours de 110,00 USD.*PRU de 100,00 USD/);
  });
});

describe("Mes décisions sur une ligne en dollars", () => {
  /** Un an et demi de semaines au même cours, en dollars. */
  const semaines = (close) =>
    Array.from({ length: 78 }, (_, i) => ({
      date: new Date(Date.UTC(2025, 0, 6 + 7 * i)).toISOString().slice(0, 10), close, high: close * 1.02, low: close * 0.98,
    }));

  it("compare une vente en euros au taux de SA semaine, puis au taux d'aujourd'hui", async () => {
    // Vendu 100 € quand le titre cotait 200 USD et le dollar 0,50 €.
    // Aujourd'hui 200 USD à 0,60 € : garder vaudrait 120 €, soit 20 € de plus.
    api.fetchHistory.mockImplementation(async (symboles) =>
      symboles.map((s) => {
        if (s === "NVDA") return { symbol: s, ok: true, currency: "USD", series: semaines(200) };
        if (s === "EURUSD=X") return { symbol: s, ok: true, currency: "USD", series: semaines(2) };
        return { symbol: s, ok: false, series: [] };
      })
    );
    api.fetchTauxChange.mockResolvedValue([{ devise: "USD", ok: true, versEuro: 0.6 }]);
    const operations = [{ id: "v", type: "VENTE", date: "2026-02-04", asset: "NVDA", quantity: 1, price: 100 }];
    render(<MesDecisions bourse={{ positions: [], operations }} />);
    await screen.findByText("NVDA");
    const ligne = screen.getByText("NVDA").closest("li");
    await waitFor(() => expect(texte(ligne)).toContain("+20 €"));
    expect(texte(ligne)).toContain("vendus à 100,00 €");
    expect(texte(ligne)).toContain("120,00 €");
    expect(within(ligne).queryByText(/hors de la fourchette/)).toBeNull();
  });
});

describe("actualisation des cours", () => {
  function Banc({ initial, surEtat }) {
    const [bourse, setBourse] = useStateReact(initial);
    const [historique, setHistorique] = useStateReact([{ date: "2000-01-01", valeur: 0 }]);
    surEtat(bourse);
    const { refreshPrices } = useSuiviBourse({ bourse, setBourse, bourseHistory: historique, setBourseHistory: setHistorique });
    return <button onClick={refreshPrices}>Actualiser</button>;
  }

  it("convertit une ligne de Londres, cotée en pence", async () => {
    let etat;
    api.fetchHistory.mockResolvedValue([]);
    api.fetchQuotes.mockImplementation(async (s) => s.map((symbol) => ({ symbol, ok: true, price: 250, previousClose: 250, currency: "GBp" })));
    // La route de change ne connaît que les codes ISO : elle répond « GBP ».
    api.fetchTauxChange.mockImplementation(async (d) => d.map((x) => ({ devise: x.toUpperCase(), ok: true, versEuro: 1.2 })));
    const ligne = { id: "l", ticker: "LLOY.L", name: "Lloyds", quantity: 100, pru: 200, current_price: 200, previousClose: 200 };
    render(
      <ToastProvider>
        <Banc initial={{ positions: [ligne], operations: [], cash_pocket: 0 }} surEtat={(b) => { etat = b; }} />
      </ToastProvider>
    );
    fireEvent.click(screen.getByRole("button", { name: "Actualiser" }));
    // 100 titres × 2,50 £ × 1,20 = 300 €, et non 25 000 €.
    await waitFor(() => expect(valeurPosition(etat.positions[0])).toBeCloseTo(300, 6));
  });
});
