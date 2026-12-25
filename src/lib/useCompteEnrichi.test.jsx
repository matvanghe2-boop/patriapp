import { useLayoutEffect } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, cleanup, act } from "@testing-library/react";

vi.mock("./supabaseClient", () => ({ supabase: null, isSupabaseConfigured: false }));
// La vraie lecture, comptée.
vi.mock("./compteCourant", async (importer) => {
  const vrai = await importer();
  return { ...vrai, enrichir: vi.fn(vrai.enrichir) };
});
// Le temps mort arrive quand le test le décide.
const file = [];
vi.mock("./tempsMort", () => ({
  quandLibre: (f) => {
    file.push(f);
    return () => file.splice(file.indexOf(f), 1);
  },
}));

import { enrichir } from "./compteCourant";
import { budgetMoyen } from "./analyseCompte";
import { moisDeReference } from "./santeFinanciere";
import { mouvementsAutresComptes, estimerSolde } from "./liensComptes";
import { PatrimoineProvider, usePatrimoine } from "./PatrimoineContext";
import { deplier, resumer } from "./useCompteEnrichi";

// Un an d'opérations inventées : achats, remboursement, loyer, salaire,
// virements vers un livret et vers une personne, dépense mise à part.
const operations = [];
for (let m = 1; m <= 12; m++) {
  const mm = String(m).padStart(2, "0");
  const ajouter = (jour, libelle, montant, plus = {}) =>
    operations.push({
      id: `${mm}-${operations.length}`, date: `2026-${mm}-${jour}`, ordre: operations.length, libelle, montant, complements: [], ...plus,
    });
  ajouter("02", "VIR SEPA SALAIRE ENTREPRISE TEST", 210000 + m * 137);
  ajouter("03", "PRLV SEPA EDF", -6123 - m);
  ajouter("05", `CARTE 04/${mm}/26 CARREFOUR 0123 CB*1234`, -8765 - m * 311);
  ajouter("06", `CARTE 05/${mm}/26 CARREFOUR 0123 CB*1234`, 1500);
  ajouter("10", "VIR INST Virement depuis BoursoBank", -15000, { complements: ["LIVRET A"] });
  ajouter("12", "VIR INST Vir train de Jean DUPONT", -4200);
  if (m === 7) ajouter("20", "CARTE 19/07/26 AIRBNB CB*1234", -99999, { horsBudget: true });
}
const releves = [
  { id: "r1", debut: "2026-01-01", fin: "2026-12-14", soldeDebut: 100000, soldeFin: 345678, titulaire: "DUPONT LUCIE", compte: "1" },
];
const regles = [{ cle: "EDF", categorie: "logement" }];
const livrets = [
  {
    id: "l1", name: "Livret A", balance: 5000, rate: 0.024, ceiling: 22950,
    mouvements: [
      { id: "mv1", date: "2026-12-11", montant: 150, nature: "depot" },
      { id: "mv2", date: "2026-12-20", montant: 80, nature: "depot" },
    ],
  },
];
const provisoires = [{ id: "p1", date: "2026-12-18", montant: -2550, libelle: "Cadeau" }];
const bourse = { cash_pocket: 0, operations: [], positions: [] };

const poser = (cle, valeur) => localStorage.setItem(`patrimoine:${cle}`, JSON.stringify(valeur));

let vu;
function Sonde() {
  const valeurs = usePatrimoine();
  useLayoutEffect(() => {
    vu = valeurs;
  });
  return null;
}
const ouvrir = () => render(<PatrimoineProvider><Sonde /></PatrimoineProvider>);
const nombres = (p) => ({
  solde: p.compteSolde.solde, ajustement: p.compteSolde.ajustement, liens: [...p.compteSolde.liens.keys()],
  budget: p.budgetReel, cash: p.cash, profil: p.profile, net: p.patrimoineNet, matelas: p.matelasMois,
  matelasPrudent: p.matelasMoisPrudent, reserve: p.matelasCompteCourant, reference: p.depensesMoisReference,
});

beforeEach(() => {
  localStorage.clear();
  window.location.hash = "";
  file.length = 0;
  poser("compteOperations", operations);
  poser("compteReleves", releves);
  poser("compteRegles", regles);
  poser("compteProvisoires", provisoires);
  poser("livrets", livrets);
  poser("bourse", bourse);
  enrichir.mockClear();
});
afterEach(cleanup);

describe("le résumé donne les mêmes centimes que la liste entière", () => {
  it("solde estimé, budget réel et mois de référence", () => {
    const enrichies = enrichir(operations, { regles, titulaire: "DUPONT LUCIE" });
    const relu = deplier(JSON.parse(JSON.stringify(resumer(enrichies))));
    const mouvements = mouvementsAutresComptes({ bourse, livrets });
    const solde = (ops) => estimerSolde({ releves, provisoires, mouvements, operations: ops });
    expect(solde(relu)).toEqual(solde(enrichies));
    expect(solde(enrichies).liens.size).toBeGreaterThan(0);
    expect(budgetMoyen(relu)).toEqual(budgetMoyen(enrichies));
    expect(moisDeReference(relu)).toEqual(moisDeReference(enrichies));
    expect(moisDeReference(enrichies).moisObserves).toBe(12);
  });
});

describe("à l'ouverture", () => {
  it("la seconde ouverture sur l'accueil ne relit rien avant le temps mort", () => {
    ouvrir();
    expect(enrichir).toHaveBeenCalledTimes(1);
    expect(vu.compteEnLecture).toBe(false);
    const attendu = nombres(vu);
    cleanup();
    enrichir.mockClear();

    ouvrir();
    expect(enrichir).not.toHaveBeenCalled();
    expect(vu.compteEnLecture).toBe(true);
    expect(vu.compteEnrichies).toBeUndefined();
    expect(nombres(vu)).toEqual(attendu);

    act(() => file.slice().forEach((f) => f()));
    expect(enrichir).toHaveBeenCalledTimes(1);
    expect(vu.compteEnrichies).toHaveLength(operations.length);
    expect(nombres(vu)).toEqual(attendu);
  });

  it("un autre écran, une opération ou une règle changée : tout est relu d'emblée", () => {
    ouvrir();
    cleanup();

    window.location.hash = "#/compte";
    ouvrir();
    expect(vu.compteEnLecture).toBe(false);
    cleanup();

    window.location.hash = "";
    poser("compteOperations", operations.map((o, i) => (i === 3 ? { ...o, categorieManuelle: "loisirs" } : o)));
    ouvrir();
    expect(vu.compteEnLecture).toBe(false);
    cleanup();

    poser("compteRegles", []);
    ouvrir();
    expect(vu.compteEnLecture).toBe(false);
  });

  it("quitter l'accueil avant le temps mort lit la liste tout de suite", () => {
    ouvrir();
    cleanup();
    ouvrir();
    expect(vu.compteEnLecture).toBe(true);
    act(() => void window.dispatchEvent(new HashChangeEvent("hashchange")));
    expect(vu.compteEnLecture).toBe(false);
  });

  it("le résumé part avec les opérations", () => {
    ouvrir();
    expect(localStorage.getItem("patrimoine:__resumeCompte")).not.toBeNull();
    act(() => vu.setCompteOperations([]));
    expect(localStorage.getItem("patrimoine:__resumeCompte")).toBeNull();
  });
});
