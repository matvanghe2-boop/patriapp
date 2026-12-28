import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { CLES_CRITERES, FAMILLES } from "../../../shared/analyse/catalogue.js";
import { encoderAnalyse } from "../../../shared/analyse/instantane.js";
import { _oublierAnalyse } from "../../lib/analyse";
import AnalyseLignes from "./AnalyseLignes";
import Sensibilites, { fondsEnDouble } from "./Sensibilites";

const titres = Array.from({ length: 40 }, (_, i) => ({
  symbole: `T${i}.PA`, nom: `Titre ${i}`, secteur: "Technology", industrie: "Logiciels", pays: "France", devise: "EUR", verse: true,
  mesures: Object.fromEntries(CLES_CRITERES.map((c) => [c, i + 1])),
}));
const position = (ticker, plus = {}) => ({ id: ticker, ticker, name: `Ligne ${ticker}`, type: "Action", quantity: 731, pru: 87.31, current_price: 91.27, ...plus });
const essai = {
  version: 1,
  volets: { europe: { de: "2018-12-31", a: "2026-06-30", societes: 701 }, etatsUnis: { de: "2013-06-30", a: "2026-06-30", societes: 400 } },
  familles: Object.fromEntries(FAMILLES.map((f) => [f.cle, { verdict: f.cle === "dividende" ? "demontre" : "nonDemontre" }])),
};
const signaux = {
  dirigeants: { etat: "ok", achats: { nombre: 2, montant: 3e6 }, ventes: { nombre: 0, montant: 0 }, autres: 0, partiel: false, operations: [{ date: "2026-11-03", sens: "achat", montant: 3e6, fonction: "administrateur", lien: "https://exemple.test/1" }] },
  ventesADecouvert: { etat: "panne", raison: "HTTP 503" },
  presse: { etat: "ok", articles: [] },
};

const demandes = [];
let reponses;
beforeEach(() => {
  _oublierAnalyse();
  demandes.length = 0;
  reponses = {
    "/analyse/instantane.json": encoderAnalyse(titres, { genereLe: "2026-12-27T06:00:00Z" }),
    "/analyse/essai.json": essai,
    signaux,
    "/api/resume": { disponible: false, motif: "Aucun fournisseur de modèle configuré." },
  };
  vi.stubGlobal("fetch", async (url, options) => {
    demandes.push(decodeURIComponent(String(url)) + (options?.body ?? ""));
    const u = new URL(url, "http://x");
    const corps = reponses[u.searchParams.get("action") ?? u.pathname];
    return { ok: Boolean(corps), status: corps ? 200 : 502, json: async () => corps ?? { error: "Source indisponible" } };
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("analyse des lignes", () => {
  it("note les sociétés, écarte les fonds et dit ce que l'essai a montré", async () => {
    render(<AnalyseLignes positions={[position("T30.PA"), position("CW8.PA", { type: "ETF" }), position("INCONNU")]} />);
    const ligne = await screen.findByRole("button", { name: /Ligne T30\.PA/ });
    for (const f of FAMILLES) expect(within(ligne).getByText(`${f.libelle} :`)).toBeTruthy();
    expect(screen.getByText(/Non analysable ici : Ligne CW8\.PA/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /CW8/ })).toBeNull();
    expect(await screen.findByText(/non notée\. Source indisponible/)).toBeTruthy();
    expect(screen.getByText(/6 de ces 7 notes n'ont rien prédit/)).toBeTruthy();
    expect(screen.getByText(/Dividende : les mieux notées ont ensuite fait un peu mieux\. Qualité, Solidité.* : aucun effet mesuré/)).toBeTruthy();
  });

  it("ouvre le dossier ; une source en panne se nomme, l'absence de modèle ne bloque rien", async () => {
    render(<AnalyseLignes positions={[position("T30.PA")]} />);
    fireEvent.click(await screen.findByRole("button", { name: /Ligne T30\.PA/ }));
    const dossier = await screen.findByRole("dialog");
    expect(await within(dossier).findByText(/2 achats \(3,0 M€\), aucune vente\./)).toBeTruthy();
    expect(within(dossier).getByText(/L'AMF n'a pas répondu \(HTTP 503\)\. Ce n'est pas une absence de signal\./)).toBeTruthy();

    fireEvent.click(within(dossier).getByRole("button", { name: /^Qualité/ }));
    expect(within(dossier).getByText(/Sur le passé, cette note n'a rien prédit/)).toBeTruthy();
    expect(within(dossier).getAllByText(/^médiane /).length).toBeGreaterThan(3);
    expect(within(dossier).getAllByText(/Source : comptes annuels\./).length).toBeGreaterThan(3);

    fireEvent.click(within(dossier).getByRole("button", { name: /Résumer ce dossier avec une IA/ }));
    expect(await within(dossier).findByText(/La synthèse n'est pas disponible/)).toBeTruthy();
    expect(within(dossier).getByText("Les sept familles")).toBeTruthy();

    // Ce qui part décrit la société, jamais la ligne détenue.
    const partis = demandes.join("\n");
    expect(partis).toContain("T30.PA");
    for (const secret of ["731", "87.31", "87,31", "91.27", "91,27", "Ligne T30"]) expect(partis).not.toContain(secret);
  });

  it("dit que le relevé manque au lieu d'une carte vide", async () => {
    delete reponses["/analyse/instantane.json"];
    render(<AnalyseLignes positions={[position("T30.PA")]} />);
    expect((await screen.findByRole("alert")).textContent).toContain("Relevé d'analyse indisponible");
  });

  it("repliée, ne télécharge rien", async () => {
    render(<AnalyseLignes positions={[position("T30.PA")]} replie onBasculer={() => {}} />);
    await new Promise((f) => setTimeout(f, 20));
    expect(demandes).toEqual([]);
  });
});

describe("sensibilités", () => {
  it("n'envoie que des symboles, et l'ordre ne trahit pas les poids", async () => {
    render(<Sensibilites positions={[position("ZZ.PA", { quantity: 9000 }), position("AA.PA")]} />);
    await waitFor(() => expect(demandes).toHaveLength(1));
    expect(demandes[0]).toMatch(/symbols=AA\.PA,ZZ\.PA,/);
    expect(demandes[0]).not.toMatch(/9000|731|87\.31|91\.27/);
    expect((await screen.findByRole("alert")).textContent).toContain("Les cours sont indisponibles");
  });

  it("signale deux fonds du même indice, pas un fonds seul", () => {
    const etf = (t, n) => position(t, { type: "ETF", name: n });
    expect(fondsEnDouble([etf("CW8.PA", "Amundi World"), etf("EWLD.PA", "Amundi World 2"), position("T1.PA")])).toHaveLength(1);
    expect(fondsEnDouble([etf("CW8.PA", "Amundi World")])).toEqual([]);
  });
});

describe("cas relevés à la relecture", () => {
  const ouvrirSignaux = async (dirigeants) => {
    reponses.signaux = { ...signaux, dirigeants: { ...signaux.dirigeants, ...dirigeants } };
    render(<AnalyseLignes positions={[position("T30.PA")]} />);
    fireEvent.click(await screen.findByRole("button", { name: /Ligne T30\.PA/ }));
    return within(await screen.findByRole("dialog"));
  };

  it("note toutes les valeurs hors univers, même au-delà de six", async () => {
    const symboles = ["AAPL", "MSFT", "KO", "JPM", "PEP", "MCD", "IBM", "INTC"];
    reponses.fundamentals = { nom: "Société", secteur: "Technology", devise: "EUR", deviseComptes: "EUR", historique: [{ exercice: "2025-12-31" }] };
    reponses.history = [];
    render(<AnalyseLignes positions={symboles.map((s) => position(s))} />);
    for (const s of symboles) expect(await screen.findByRole("button", { name: new RegExp(`Ligne ${s}`) })).toBeTruthy();
    expect(screen.queryByText(/notation en cours/)).toBeNull();
  });

  it("nomme une ligne sans cours au lieu de la faire disparaître", async () => {
    render(<AnalyseLignes positions={[position("T30.PA"), position("T3.PA", { current_price: 0, name: "Valeur suspendue" })]} />);
    expect(await screen.findByText(/Sans cours ou sans symbole, donc non analysé : Valeur suspendue/)).toBeTruthy();
  });

  it("n'affirme pas « aucun achat » quand rien n'a pu être lu", async () => {
    const rien = { achats: { nombre: 0, montant: 0 }, ventes: { nombre: 0, montant: 0 }, operations: [] };
    const d = await ouvrirSignaux({ ...rien, lues: 0, illisibles: 3 });
    expect(await d.findByText(/3 déclarations publiées, aucune lisible pour le moment\. Ce n'est pas une absence de signal\./)).toBeTruthy();
    expect(d.queryByText(/Aucun achat/)).toBeNull();
  });

  it("donne sa devise à une opération, et dit qu'un montant manque", async () => {
    const o = signaux.dirigeants.operations[0];
    const d = await ouvrirSignaux({ achats: { nombre: 3, montant: 3e6, horsTotal: 2 }, operations: [o, { ...o, montant: 2e6, devise: "Dollar", date: "2026-10-01" }, { ...o, montant: null, date: "2026-09-01" }] });
    expect(await d.findByText(/3 achats \(3,0 M€, dont 2 hors total\)/)).toBeTruthy();
    expect(d.getByText(/achat de 2,0 M \(Dollar\)/)).toBeTruthy();
    expect(d.getByText(/achat, montant non lu/)).toBeTruthy();
  });

  it("demande le change des lignes en devise, par symbole seulement", async () => {
    reponses.history = [{ symbol: "NOVO-B.CO", ok: true, currency: "DKK", series: [{ date: "2026-12-21", close: 1 }] }, { symbol: "AAPL", ok: true, currency: "USD", series: [{ date: "2026-12-21", close: 1 }] }];
    render(<Sensibilites positions={[position("NOVO-B.CO"), position("AAPL")]} />);
    await waitFor(() => expect(demandes).toHaveLength(2));
    expect(demandes[1]).toMatch(/symbols=EURDKK=X&/);
    expect(demandes[1]).not.toMatch(/731|87\.31|91\.27/);
  });
});
