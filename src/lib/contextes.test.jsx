/**
 * Le Contexte partagé, coupé en trois : comptes, bourse, réglages.
 *
 * Deux garanties. Les valeurs d'abord : `usePatrimoine` rend les mêmes clés et
 * les mêmes montants qu'avant la coupe (l'instantané a été écrit par le code
 * d'avant la coupe, sur des données inventées ; `compteEnLecture`, arrivée avec
 * `useCompteEnrichi`, y est la seule clé que la version en ligne n'a pas). Les rendus ensuite : un cours ou un
 * réglage qui bouge ne redessine pas un écran qui ne lit que les comptes.
 */
import { createHash } from "node:crypto";
import { useLayoutEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render } from "@testing-library/react";

vi.mock("./supabaseClient", () => ({ supabase: null, isSupabaseConfigured: false }));

import { DEMO_DATASET, PatrimoineProvider, useBourse, useComptes, usePatrimoine, useReglages } from "./PatrimoineContext";

const poser = (donnees) => {
  for (const [cle, valeur] of Object.entries(donnees)) localStorage.setItem(`patrimoine:${cle}`, JSON.stringify(valeur));
};

/** Un patrimoine inventé qui passe par tous les calculs : relevé, devise, dette, virement vers un livret. */
const COMPLET = {
  ...DEMO_DATASET,
  livrets: [
    {
      id: "l1", name: "Livret A", balance: 5230.4, rate: 0.024, limit: 22950, envelope: "Livret",
      mouvements: [{ id: "mv1", date: "2026-12-11", montant: 150, nature: "depot" }, { id: "mv2", date: "2026-12-20", montant: 80, nature: "depot" }],
    },
    { id: "l2", name: "LDDS", balance: 1200, rate: 0.017, limit: 12000, envelope: "Livret" },
  ],
  dettes: [{ id: "d1", name: "Prêt inventé", amount: 1450.55 }],
  bourse: {
    envelope: "PEA", cash_pocket: 312.7,
    positions: [
      { id: "p1", ticker: "CW8.PA", name: "ETF Monde", quantity: 3, pru: 420, current_price: 465.5, type: "ETF" },
      { id: "p2", ticker: "XYZ", name: "Titre en dollars", quantity: 7, pru: 100, current_price: 131.2, currency: "USD", fxRate: 0.91, type: "Action" },
    ],
    operations: [{ id: "o1", type: "VERSEMENT", amount: 500, date: "2026-12-16" }],
  },
  compteOperations: [9, 10, 11, 12].flatMap((m) => [
    { id: `s${m}`, date: `2026-${String(m).padStart(2, "0")}-02`, ordre: m * 10, libelle: "VIR SEPA SALAIRE ENTREPRISE TEST", montant: 210000 + m * 137, complements: [] },
    { id: `c${m}`, date: `2026-${String(m).padStart(2, "0")}-05`, ordre: m * 10 + 1, libelle: "CARTE CARREFOUR CB*1234", montant: -48765 - m * 311, complements: [] },
    { id: `e${m}`, date: `2026-${String(m).padStart(2, "0")}-07`, ordre: m * 10 + 2, libelle: "PRLV SEPA EDF", montant: -6123, complements: [] },
  ]),
  compteReleves: [{ id: "r1", debut: "2026-09-01", fin: "2026-12-14", soldeDebut: 100000, soldeFin: 345678, titulaire: "DUPONT LUCIE", compte: "1" }],
  compteProvisoires: [{ id: "p1", date: "2026-12-18", montant: -2550, libelle: "Cadeau" }],
};

let vu;
function Tout() {
  const valeurs = usePatrimoine();
  useLayoutEffect(() => {
    vu = valeurs;
  });
  return null;
}
const ouvrir = (enfants = null) => render(<PatrimoineProvider><Tout />{enfants}</PatrimoineProvider>);

/** Les nombres en clair, les listes en empreinte : l'instantané reste lisible. */
const photographier = (valeurs) =>
  Object.fromEntries(
    Object.entries(valeurs).sort(([a], [b]) => (a < b ? -1 : 1)).map(([cle, v]) => {
      if (typeof v === "function") return [cle, "fonction"];
      if (v === null || typeof v !== "object") return [cle, v];
      const texte = JSON.stringify(v, (_, x) => (x instanceof Map ? [...x] : x instanceof Set ? [...x] : x));
      return [cle, texte.length < 90 ? texte : `${texte.length} signes, ${createHash("sha1").update(texte).digest("hex").slice(0, 12)}`];
    })
  );

beforeEach(() => {
  localStorage.clear();
  window.location.hash = "#/compte";
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-24T10:00:00Z"));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("usePatrimoine rend les mêmes valeurs qu'avant la coupe", () => {
  it.each([["patrimoine vide", {}], ["jeu d'exemple", DEMO_DATASET], ["relevés, devise et dette", COMPLET]])("%s", (_, donnees) => {
    poser(donnees);
    ouvrir();
    expect(photographier(vu)).toMatchSnapshot();
  });
});

describe("chaque écran ne suit que ce qu'il lit", () => {
  const compter = () => {
    const rendus = { comptes: 0, bourse: 0, reglages: 0 };
    const Comptes = () => (useComptes(), useLayoutEffect(() => void (rendus.comptes += 1)), null);
    const Bourse = () => (useBourse(), useLayoutEffect(() => void (rendus.bourse += 1)), null);
    const Reglages = () => (useReglages(), useLayoutEffect(() => void (rendus.reglages += 1)), null);
    poser(COMPLET);
    ouvrir(<><Comptes /><Bourse /><Reglages /></>);
    const depart = { ...rendus };
    return () => Object.fromEntries(Object.keys(rendus).map((c) => [c, rendus[c] - depart[c]]));
  };

  it("un cours qui bouge ne redessine que la bourse", () => {
    const depuis = compter();
    const net = vu.patrimoineNet;
    act(() => vu.setBourseAuto((b) => ({ ...b, positions: b.positions.map((p) => ({ ...p, current_price: p.current_price + 1 })) })));
    expect(vu.patrimoineNet).not.toBe(net);
    expect(depuis()).toEqual({ comptes: 0, bourse: 1, reglages: 0 });
  });

  it("un réglage ne redessine que les réglages", () => {
    const depuis = compter();
    act(() => vu.basculerWidget("positions"));
    act(() => vu.setSim((s) => ({ ...s, years: 12 })));
    expect(depuis()).toEqual({ comptes: 0, bourse: 0, reglages: 2 });
  });

  it("un livret ne redessine que les comptes, et la façade suit", () => {
    const depuis = compter();
    const net = vu.patrimoineNet;
    act(() => vu.setLivrets((l) => l.map((x) => (x.id === "l2" ? { ...x, balance: x.balance + 100 } : x))));
    expect(vu.patrimoineNet).toBeCloseTo(net + 100, 6);
    expect(depuis()).toEqual({ comptes: 1, bourse: 0, reglages: 0 });
  });

  it("un versement en bourse corrige bien le solde estimé du compte", () => {
    const depuis = compter();
    const solde = vu.compteSolde.solde;
    act(() => vu.setBourse((b) => ({ ...b, operations: [...b.operations, { id: "o2", type: "VERSEMENT", amount: 40, date: "2026-12-22" }] })));
    expect(vu.compteSolde.solde).toBe(solde - 4000);
    expect(depuis().comptes).toBe(1);
  });
});
