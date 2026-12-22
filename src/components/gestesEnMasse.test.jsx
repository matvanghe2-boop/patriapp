import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import Operations from "./Operations";
import ReconstruireHistorique from "./ReconstruireHistorique";
import RetablirHistorique from "./RetablirHistorique";
import { ToastProvider } from "../lib/ToastContext";
import { usePersistentState } from "../lib/storage";
import { garderCopie } from "../lib/sauvegardeAuto";

vi.mock("../lib/sauvegardeAuto", async (original) => ({ ...(await original()), garderCopie: vi.fn(async () => true) }));

/*
 * Les gestes qui réécrivent des données en masse : une copie est gardée avant,
 * et « Annuler » doit se retrouver dans le stockage, pas seulement à l'écran.
 */
const lu = (cle) => JSON.parse(localStorage.getItem(`patrimoine:${cle}`));
const ordre = (id, type, date, quantity, price, plus = {}) => ({
  id, type, date, asset: "AAA", quantity, price, fees: 0, montantNet: quantity * price, plusValueRealisee: null, ...plus,
});
const BOURSE = {
  operations: [ordre("v", "VENTE", "2026-03-01", 5, 180, { plusValueRealisee: -20 }), ordre("b", "ACHAT", "2026-02-01", 10, 200), ordre("a", "ACHAT", "2026-01-01", 10, 100)],
  positions: [{ id: "p", ticker: "AAA", name: "Alpha", quantity: 15, pru: 140, current_price: 150 }],
  cash_pocket: 500,
  ledgerBaseline: {
    at: "2026-06-01", operationIds: ["v", "b", "a"], cashOpening: 500, investedOpening: 1000,
    lots: { AAA: { quantity: 15, pru: 140, totalBuyFees: 0 } },
  },
};
const VERSEMENT = { id: "d", type: "VERSEMENT", date: "2026-01-01", asset: null, amount: 300, montantNet: 300, origine: "ajustement-cash" };

function Banc({ cle, children }) {
  const [valeur, setValeur] = usePersistentState(cle, null);
  return children(valeur, setValeur);
}
const monter = (cle, depart, children) => {
  localStorage.setItem(`patrimoine:${cle}`, JSON.stringify(depart));
  render(<ToastProvider><Banc cle={cle}>{children}</Banc></ToastProvider>);
};
const clic = (name) => fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  localStorage.clear();
  garderCopie.mockClear();
});

describe("gestes en masse — « Annuler » est enregistré", () => {
  it("après une reconstruction", async () => {
    monter("bourse", BOURSE, (b, setB) => <ReconstruireHistorique bourse={b} setBourse={setB} />);
    clic("Voir ce qui changerait");
    clic(/^Recalculer/);
    await waitFor(() => expect(lu("bourse").positions[0].pru).toBe(150));
    clic(/^Annuler$/);
    expect(lu("bourse")).toEqual(BOURSE);
  });

  it("après un rétablissement", async () => {
    const abime = [{ date: "2026-07-01", valeur: 700, capital: 900, recalcule: true }, { date: "2026-07-02", valeur: 1005, capital: 1000 }];
    monter("bourseHistory", abime, (h, setH) => <RetablirHistorique bourseHistory={h} setBourseHistory={setH} />);
    const contenu = JSON.stringify({ bourseHistory: [{ date: "2026-07-01", valeur: 1000, capital: 1000 }] });
    fireEvent.change(screen.getByLabelText("Sauvegarde Patrium"), { target: { files: [new File([contenu], "s.json")] } });
    fireEvent.click(await screen.findByRole("button", { name: "Rétablir ces relevés" }));
    await waitFor(() => expect(lu("bourseHistory")[0].valeur).toBe(1000));
    clic(/annuler/i);
    expect(lu("bourseHistory")).toEqual(abime);
  });
});

describe("gestes en masse — une copie est gardée avant", () => {
  const journal = (operations) => monter("bourse", { positions: [], cash_pocket: 300, operations }, (b, setB) => <Operations bourse={b} setBourse={setB} />);

  it("d'effacer tout le journal", () => {
    journal([VERSEMENT]);
    clic(/Tout effacer/);
    expect(garderCopie).toHaveBeenCalledWith("avant d'effacer le journal", expect.objectContaining({ bourse: expect.objectContaining({ operations: [VERSEMENT] }) }));
  });

  it.each([/^Convertir/, /^Supprimer ces/])("de réparer le journal (%s)", (bouton) => {
    journal([VERSEMENT]);
    clic("Voir ce qui changerait");
    clic(bouton);
    expect(garderCopie).toHaveBeenCalledWith("avant de réparer le journal", expect.objectContaining({ bourse: expect.objectContaining({ operations: [VERSEMENT] }) }));
  });
});
