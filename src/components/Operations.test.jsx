import { describe, it, expect, vi } from "vitest";
import { useEffect, useState } from "react";
import { render, screen, within, fireEvent, waitFor } from "@testing-library/react";

import Operations from "./Operations";
import { ToastProvider } from "../lib/ToastContext";
import { parseOperationPdf } from "../lib/api";
import { resultatsParLigne } from "../lib/resultatLignes";

vi.mock("../lib/api", async (original) => ({ ...(await original()), parseOperationPdf: vi.fn() }));

/**
 * Régression : un versement saisi depuis « Nouvelle opération » ne faisait
 * RIEN. Le formulaire l'envoie sans titre (`asset: null`), et la
 * comptabilisation appelait `order.asset.toUpperCase()` : l'exception partait
 * dans le gestionnaire d'événement, sans message ni écriture.
 *
 * Le test passe par le vrai formulaire et le vrai journal, parce que c'est
 * leur rencontre qui cassait — chacun pris isolément fonctionnait.
 */
let dernierEtat = null;
function Banc({ initial }) {
  const [bourse, setBourse] = useState(initial);
  // Relevé dans un effet, pas pendant le rendu : le rendu doit rester pur.
  useEffect(() => {
    dernierEtat = bourse;
  }, [bourse]);
  return <Operations bourse={bourse} setBourse={setBourse} />;
}

const BOURSE = { positions: [], operations: [], cash_pocket: 100 };

function saisirMouvement(type, montant) {
  fireEvent.click(screen.getByRole("button", { name: /Nouvelle Opération/i }));
  fireEvent.click(screen.getByRole("button", { name: new RegExp(type, "i") }));
  fireEvent.change(screen.getByLabelText(/Montant \(€\)/), { target: { value: montant } });
  fireEvent.click(screen.getByRole("button", { name: /Valider l'opération/i }));
}

describe("Operations — versement et retrait", () => {
  it("enregistre un versement de 2 000 € et crédite la poche cash", () => {
    render(<ToastProvider><Banc initial={BOURSE} /></ToastProvider>);
    saisirMouvement("^Versement$", "2000");

    expect(dernierEtat.operations).toHaveLength(1);
    expect(dernierEtat.operations[0]).toMatchObject({ type: "VERSEMENT", amount: 2000, asset: null, origine: "saisie" });
    expect(dernierEtat.cash_pocket).toBe(2100);
    expect(screen.getByText(/Versement enregistré/)).toBeTruthy();
    // Le formulaire se referme : c'est le signe visible que l'écriture a pris.
    expect(screen.queryByRole("button", { name: /Valider l'opération/i })).toBeNull();
  });

  it("dit pourquoi « 2 000 » est refusé au lieu de ne rien faire", () => {
    render(<ToastProvider><Banc initial={BOURSE} /></ToastProvider>);
    saisirMouvement("^Versement$", "2 000");
    expect(dernierEtat.operations).toHaveLength(0);
    expect(screen.getByRole("alert").textContent).toMatch(/sans espace/);
  });

  it("enregistre un retrait et débite la poche cash", () => {
    render(<ToastProvider><Banc initial={{ ...BOURSE, cash_pocket: 500 }} /></ToastProvider>);
    saisirMouvement("^Retrait$", "200");

    expect(dernierEtat.operations[0]).toMatchObject({ type: "RETRAIT", amount: 200 });
    expect(dernierEtat.cash_pocket).toBe(300);
  });
});

/**
 * Régression : corriger le prix d'une vente recalculait le montant encaissé mais
 * gardait l'ancienne plus-value. Le réalisé restait faux, et le capital engagé
 * de la ligne (montant − plus-value) partait avec lui.
 */
describe("Operations — correction d'une vente", () => {
  // Dix titres achetés 100 €, cinq revendus 120 € : +100 €, prix de revient 100 €.
  const APRES_VENTE = {
    cash_pocket: 0,
    positions: [{ id: "p1", ticker: "AI.PA", name: "Air Liquide", quantity: 5, pru: 100, current_price: 100 }],
    operations: [
      { id: "v", date: "2026-03-10", type: "VENTE", asset: "AI.PA", quantity: 5, price: 120, fees: 0, montantNet: 600, plusValueRealisee: 100 },
      { id: "a", date: "2026-01-10", type: "ACHAT", asset: "AI.PA", quantity: 10, price: 100, fees: 0, montantNet: 1000 },
    ],
  };

  it("fait suivre la plus-value au prix corrigé, sans toucher au capital engagé", () => {
    render(<ToastProvider><Banc initial={APRES_VENTE} /></ToastProvider>);
    fireEvent.click(screen.getAllByTitle("Modifier cette opération")[0]);
    fireEvent.change(screen.getByLabelText(/Prix unitaire/), { target: { value: "220" } });
    fireEvent.click(screen.getByRole("button", { name: /Enregistrer les modifications/i }));

    const vente = dernierEtat.operations.find((o) => o.id === "v");
    expect(vente).toMatchObject({ price: 220, montantNet: 1100, plusValueRealisee: 600 });
    const [ligne] = resultatsParLigne(dernierEtat.operations, dernierEtat.positions);
    expect(ligne.totalInvested).toBeCloseTo(1000, 6);
    expect(ligne.rendementPct).toBeCloseTo(60, 6);
  });

  it("empêche de changer un achat en vente, et dit quoi faire", () => {
    render(<ToastProvider><Banc initial={APRES_VENTE} /></ToastProvider>);
    fireEvent.click(screen.getAllByTitle("Modifier cette opération")[1]);
    // La liste a aussi un filtre « Vente » : on vise celui du formulaire.
    const formulaire = within(screen.getByLabelText(/Prix unitaire/).closest("form"));
    const vente = formulaire.getByRole("button", { name: /^Vente$/i });
    expect(vente).toBeDisabled();
    expect(vente).toHaveAccessibleDescription(/ne peut pas devenir une vente/);
  });
});

/**
 * Régressions de l'audit du 2026-12-22 : le portefeuille et le journal doivent
 * raconter la même histoire après une suppression ou une correction.
 */
describe("Operations — le journal gouverne titres, cash et plus-values", () => {
  const SOCLE = { at: "2026-01-01", operationIds: [], lots: {}, cashOpening: 5000, investedOpening: 5000 };
  const ACHAT = { id: "a", date: "2026-01-10", type: "ACHAT", asset: "AI.PA", quantity: 10, price: 100, fees: 0, montantNet: 1000 };
  const VENTE = { id: "v", date: "2026-03-10", type: "VENTE", asset: "AI.PA", quantity: 5, price: 120, fees: 0, montantNet: 600, plusValueRealisee: 100 };
  const LIGNE = { id: "p1", ticker: "AI.PA", name: "Air Liquide", quantity: 5, pru: 100, current_price: 150 };
  const monter = (initial) => render(<ToastProvider><Banc initial={{ ledgerBaseline: SOCLE, ...initial }} /></ToastProvider>);
  const ouvrirFormulaire = (type, actif) => {
    fireEvent.click(screen.getByRole("button", { name: /Nouvelle Opération/i }));
    const formulaire = within(screen.getByLabelText("Actif", { selector: "input" }).closest("form"));
    fireEvent.click(formulaire.getByRole("button", { name: new RegExp(`^${type}`, "i") }));
    fireEvent.change(formulaire.getByLabelText("Actif"), { target: { value: actif } });
    return formulaire;
  };
  const modifier = (rang, prix) => {
    fireEvent.click(screen.getAllByTitle("Modifier cette opération")[rang]);
    fireEvent.change(screen.getByLabelText(/Prix unitaire/), { target: { value: prix } });
    fireEvent.click(screen.getByRole("button", { name: /Enregistrer les modifications/i }));
  };

  it("corriger un achat corrige la plus-value des ventes suivantes", () => {
    monter({ cash_pocket: 4600, positions: [LIGNE], operations: [VENTE, ACHAT] });
    modifier(1, "50");
    expect(dernierEtat.operations.find((o) => o.id === "v").plusValueRealisee).toBeCloseTo(350, 6);
    expect(dernierEtat.positions[0].pru).toBeCloseTo(50, 6);
  });

  it("supprimer le seul achat retire la ligne, et « Annuler » la rend entière", () => {
    const ligne = { ...LIGNE, quantity: 10 };
    monter({ cash_pocket: 4000, positions: [ligne], operations: [ACHAT] });
    fireEvent.click(screen.getByTitle("Supprimer cette opération"));
    expect(dernierEtat.positions).toEqual([]);
    expect(dernierEtat.cash_pocket).toBe(5000);
    expect(screen.getByText(/La ligne AI.PA part avec elle/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Annuler/i }));
    expect(dernierEtat.positions[0]).toMatchObject({ name: "Air Liquide", current_price: 150, quantity: 10 });
    expect(dernierEtat.cash_pocket).toBe(4000);
  });

  it("refuse de supprimer un achat dont une vente a besoin, et dit laquelle", () => {
    monter({ cash_pocket: 4600, positions: [LIGNE], operations: [VENTE, ACHAT] });
    fireEvent.click(screen.getAllByTitle("Supprimer cette opération")[1]);
    expect(dernierEtat.operations).toHaveLength(2);
    expect(screen.getByText(/Suppression refusée : la vente de 5 AI.PA du 10\/03\/26/)).toBeInTheDocument();
  });

  it("refuse une vente antérieure à l'achat, dans le formulaire resté ouvert", () => {
    monter({ cash_pocket: 4000, positions: [{ ...LIGNE, quantity: 10 }], operations: [ACHAT] });
    fireEvent.click(screen.getByRole("button", { name: /Nouvelle Opération/i }));
    const formulaire = within(screen.getByLabelText("Actif", { selector: "input" }).closest("form"));
    fireEvent.click(formulaire.getByRole("button", { name: /^Vente$/i }));
    fireEvent.change(formulaire.getByLabelText("Actif"), { target: { value: "AI.PA" } });
    fireEvent.change(formulaire.getByLabelText("Quantité"), { target: { value: "5" } });
    fireEvent.change(formulaire.getByLabelText(/Prix unitaire/), { target: { value: "120" } });
    fireEvent.change(formulaire.getByLabelText("Date"), { target: { value: "2026-01-05" } });
    fireEvent.click(formulaire.getByRole("button", { name: /Valider l'opération/i }));
    expect(formulaire.getByRole("alert")).toHaveTextContent(/quantité détenue insuffisante pour AI.PA au 05\/01\/26/);
    expect(dernierEtat.operations).toHaveLength(1);
  });

  /*
   * Trouvé à la relecture : seul le nouvel ordre était contrôlé. Une vente
   * antidatée prenait les titres d'une vente déjà enregistrée : trente titres
   * vendus pour vingt achetés, et l'argent des trente en poche.
   */
  it("refuse une vente antidatée qui prend les titres d'une vente déjà enregistrée", () => {
    monter({ cash_pocket: 5200, positions: [], operations: [{ ...VENTE, quantity: 10, montantNet: 1200 }, ACHAT] });
    const formulaire = ouvrirFormulaire("Vente", "AI.PA");
    fireEvent.change(formulaire.getByLabelText("Quantité"), { target: { value: "5" } });
    fireEvent.change(formulaire.getByLabelText(/Prix unitaire/), { target: { value: "150" } });
    fireEvent.change(formulaire.getByLabelText("Date"), { target: { value: "2026-02-01" } });
    fireEvent.click(formulaire.getByRole("button", { name: /Valider l'opération/i }));
    expect(formulaire.getByRole("alert")).toHaveTextContent(/la vente de 10 AI.PA du 10\/03\/26 n'aurait plus assez de titres/);
    expect(dernierEtat.operations).toHaveLength(2);
    expect(dernierEtat.cash_pocket).toBe(5200);
  });

  const vendre = (quantite, prix, date) => {
    const formulaire = ouvrirFormulaire("Vente", "AI.PA");
    fireEvent.change(formulaire.getByLabelText("Quantité"), { target: { value: quantite } });
    fireEvent.change(formulaire.getByLabelText(/Prix unitaire/), { target: { value: prix } });
    fireEvent.change(formulaire.getByLabelText("Date"), { target: { value: date } });
    fireEvent.click(formulaire.getByRole("button", { name: /Valider l'opération/i }));
  };

  it("« Annuler » ne remet pas une vente dont les titres ont été revendus entre-temps", () => {
    monter({ cash_pocket: 5200, positions: [], operations: [{ ...VENTE, quantity: 10, montantNet: 1200 }, ACHAT] });
    fireEvent.click(screen.getAllByTitle("Supprimer cette opération")[0]);
    vendre("10", "130", "2026-03-12");
    expect(dernierEtat.cash_pocket).toBe(5300);
    fireEvent.click(screen.getByRole("button", { name: /^Annuler$/i }));
    expect(dernierEtat.operations).toHaveLength(2);
    expect(dernierEtat.cash_pocket).toBe(5300);
    expect(screen.getByText(/Annulation refusée : la vente de 10 AI.PA du 12\/03\/26/)).toBeInTheDocument();
  });

  it("« Annuler » remet toujours une vente qui était déjà sans titres avant sa suppression", () => {
    const orpheline = { ...VENTE, id: "o", asset: "MC.PA" };
    monter({ cash_pocket: 5600, positions: [], operations: [orpheline] });
    fireEvent.click(screen.getByTitle("Supprimer cette opération"));
    expect(dernierEtat.operations).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: /^Annuler$/i }));
    expect(dernierEtat.operations).toHaveLength(1);
  });

  it("« Annuler » après « Tout effacer » rend exactement l'état d'avant, même après une saisie", () => {
    monter({ cash_pocket: 5200, positions: [], operations: [{ ...VENTE, quantity: 10, montantNet: 1200 }, ACHAT] });
    fireEvent.click(screen.getByRole("button", { name: /Tout effacer/i }));
    expect(dernierEtat.cash_pocket).toBe(5000);
    saisirMouvement("^Versement$", "300");
    fireEvent.click(screen.getByRole("button", { name: /^Annuler$/i }));
    expect(dernierEtat.operations.map((o) => o.id)).toEqual(["v", "a"]);
    expect(dernierEtat.cash_pocket).toBe(5200);
    expect(dernierEtat.positions).toEqual([]);
  });

  it("refuse un regroupement antidaté qui laisse une vente sans titres", () => {
    monter({ cash_pocket: 5200, positions: [], operations: [{ ...VENTE, quantity: 10, montantNet: 1200 }, ACHAT] });
    const formulaire = ouvrirFormulaire("Split", "AI.PA");
    fireEvent.change(formulaire.getByLabelText(/Nombre de titres/i), { target: { value: "0.1" } });
    fireEvent.change(formulaire.getByLabelText("Date"), { target: { value: "2026-02-01" } });
    fireEvent.click(formulaire.getByRole("button", { name: /Valider l'opération/i }));
    expect(formulaire.getByRole("alert")).toHaveTextContent(/la vente de 10 AI.PA du 10\/03\/26/);
    expect(dernierEtat.operations).toHaveLength(2);
  });

  it("dit que titres et cash ne bougent pas quand l'opération est figée", () => {
    monter({
      cash_pocket: 4600, positions: [LIGNE], operations: [VENTE, ACHAT],
      ledgerBaseline: { ...SOCLE, operationIds: ["a", "v"], cashOpening: 4600, lots: { "AI.PA": { quantity: 5, pru: 100, totalBuyFees: 0 } } },
    });
    modifier(1, "50");
    expect(dernierEtat.positions[0].pru).toBe(100);
    expect(screen.getByText(/Titres et cash ne bougent pas/)).toBeInTheDocument();
  });
});

describe("Operations — import d'un relevé", () => {
  const SOCLE = { at: "2026-01-01", operationIds: [], lots: {}, cashOpening: 5000, investedOpening: 5000 };
  const ordre = (type, date, quantity, price) => ({ type, date, asset: "AI.PA", quantity, price, fees: 0, complete: true });
  const importer = async (initial, orders, decocher = []) => {
    dernierEtat = null;
    parseOperationPdf.mockResolvedValueOnce({ orders });
    const { container } = render(<ToastProvider><Banc initial={{ ledgerBaseline: SOCLE, positions: [], operations: [], cash_pocket: 5000, ...initial }} /></ToastProvider>);
    const fichier = new File(["x"], "releve.pdf", { type: "application/pdf" });
    fireEvent.change(container.querySelector('input[type="file"]'), { target: { files: [fichier] } });
    const apercu = within(await screen.findByRole("region", { name: "Aperçu de l'import" }));
    // Rien n'est écrit tant que l'aperçu n'est pas validé.
    expect(dernierEtat.operations).toHaveLength(initial.operations?.length ?? 0);
    decocher.forEach((n) => fireEvent.click(apercu.getAllByRole("checkbox")[n]));
    fireEvent.click(apercu.getByRole("button", { name: /^Enregistrer/ }));
    // L'état se relève dans un effet, après l'affichage du message : on attend les deux.
    const attendues = (initial.operations?.length ?? 0) + orders.length - decocher.length;
    await waitFor(() => {
      expect(screen.getByText(/mouvement\(s\) importé\(s\)/)).toBeInTheDocument();
      expect(dernierEtat.operations).toHaveLength(attendues);
    });
  };

  it("importe un relevé écrit du plus récent au plus ancien", async () => {
    await importer({}, [ordre("VENTE", "2026-03-10", 5, 120), ordre("ACHAT", "2026-01-10", 10, 100)]);
    expect(screen.getByText(/2 mouvement\(s\) importé\(s\)\./)).toBeInTheDocument();
    expect(dernierEtat.positions[0]).toMatchObject({ ticker: "AI.PA", quantity: 5 });
    expect(dernierEtat.cash_pocket).toBe(4600);
  });

  it("n'enregistre pas l'ordre décoché", async () => {
    await importer({}, [ordre("ACHAT", "2026-01-10", 10, 100), ordre("ACHAT", "2026-02-10", 3, 110)], [1]);
    expect(dernierEtat.operations.map((o) => o.date)).toEqual(["2026-01-10"]);
  });

  it("signale et décoche un ordre déjà enregistré, et n'écrit rien si on annule", async () => {
    const connu = { ...ordre("ACHAT", "2026-01-10", 10, 100), transactionId: "T1" };
    parseOperationPdf.mockResolvedValueOnce({ orders: [connu] });
    const initial = { ledgerBaseline: SOCLE, positions: [], operations: [{ ...connu, id: "a", montantNet: 1000 }], cash_pocket: 4000 };
    const { container } = render(<ToastProvider><Banc initial={initial} /></ToastProvider>);
    fireEvent.change(container.querySelector('input[type="file"]'), { target: { files: [new File(["x"], "r.pdf", { type: "application/pdf" })] } });
    const apercu = within(await screen.findByRole("region", { name: "Aperçu de l'import" }));
    expect(apercu.getByText("déjà enregistré")).toBeInTheDocument();
    expect(apercu.getByRole("button", { name: /^Enregistrer/ })).toBeDisabled();
    fireEvent.click(apercu.getByRole("button", { name: "Annuler l'import" }));
    expect(screen.queryByRole("region", { name: "Aperçu de l'import" })).toBeNull();
    expect(dernierEtat.operations).toHaveLength(1);
  });

  it("achat puis vente du même jour, dans un ordre ou dans l'autre", async () => {
    await importer({}, [ordre("VENTE", "2026-03-10", 5, 120), ordre("ACHAT", "2026-03-10", 10, 100)]);
    expect(dernierEtat.operations).toHaveLength(2);
    expect(dernierEtat.positions[0].quantity).toBe(5);
  });

  it("une vente suivie d'un rachat le même jour garde le PRU d'avant le rachat", async () => {
    const achat = { id: "a", date: "2026-01-10", type: "ACHAT", asset: "AI.PA", quantity: 10, price: 100, fees: 0, montantNet: 1000 };
    const ligne = { id: "p1", ticker: "AI.PA", name: "Air Liquide", quantity: 10, pru: 100, current_price: 150 };
    await importer(
      { cash_pocket: 4000, positions: [ligne], operations: [achat] },
      [ordre("VENTE", "2026-03-10", 10, 120), ordre("ACHAT", "2026-03-10", 10, 200)]
    );
    expect(dernierEtat.operations.find((o) => o.type === "VENTE").plusValueRealisee).toBeCloseTo(200, 6);
    expect(dernierEtat.positions[0]).toMatchObject({ quantity: 10, pru: 200 });
  });
});
