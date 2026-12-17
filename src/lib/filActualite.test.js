import { describe, it, expect } from "vitest";
import { memoriserEvenements, filDe, cleEvenement } from "./filActualite";

const AUJOURDHUI = "2026-12-17";

const ev = (date, extra = {}) => ({
  ticker: "VU.PA",
  name: "VusionGroup",
  type: "Communication",
  date,
  label: `Communiqué du ${date}`,
  statut: "confirme",
  fournisseur: "info-financiere",
  lien: null,
  ...extra,
});

describe("memoriserEvenements", () => {
  it("ne garde que les événements passés ou du jour, jamais une estimation", () => {
    // Le fil raconte ce que la société a FAIT : une date à venir n'y a pas
    // sa place, et une date estimée par Yahoo n'est pas un fait.
    const m = memoriserEvenements({}, [
      ev("2026-11-05", { label: "Chiffre d'affaires T3" }),
      ev(AUJOURDHUI, { label: "Communiqué du jour" }),
      ev("2027-02-12", { label: "Résultats annuels (à venir)" }),
      ev("2026-10-01", { label: "Résultats estimés", statut: "estime", fournisseur: "yahoo" }),
    ], AUJOURDHUI);
    expect(m["VU.PA"].map((e) => e.label)).toEqual(["Communiqué du jour", "Chiffre d'affaires T3"]);
  });

  it("range par titre en capitales, du plus récent au plus ancien", () => {
    const m = memoriserEvenements({}, [
      ev("2026-09-10", { ticker: "vu.pa" }),
      ev("2026-11-20", { ticker: "VU.PA" }),
      ev("2026-10-15", { ticker: "AI.PA", name: "Air Liquide" }),
    ], AUJOURDHUI);
    expect(Object.keys(m).sort()).toEqual(["AI.PA", "VU.PA"]);
    expect(m["VU.PA"].map((e) => e.date)).toEqual(["2026-11-20", "2026-09-10"]);
  });

  it("n'efface jamais ce qui est déjà gardé quand la source ne le renvoie plus", () => {
    // La source ne remonte que 120 jours : c'est précisément pour garder
    // l'histoire au-delà que le fil a une mémoire.
    const avant = memoriserEvenements({}, [ev("2026-03-02"), ev("2026-05-14")], "2026-06-01");
    const apres = memoriserEvenements(avant, [ev("2026-11-20")], AUJOURDHUI);
    expect(apres["VU.PA"].map((e) => e.date)).toEqual(["2026-11-20", "2026-05-14", "2026-03-02"]);
  });

  it("dédoublonne par titre, type et jour, en gardant le lien déjà connu", () => {
    let m = memoriserEvenements({}, [ev("2026-11-05", { type: "Résultats", fournisseur: "yahoo" })], AUJOURDHUI);
    m = memoriserEvenements(m, [ev("2026-11-05", { type: "Résultats", lien: "https://exemple.test/cp.pdf" })], AUJOURDHUI);
    m = memoriserEvenements(m, [ev("2026-11-05", { type: "Résultats", lien: null })], AUJOURDHUI);
    expect(m["VU.PA"]).toHaveLength(1);
    expect(m["VU.PA"][0].lien).toBe("https://exemple.test/cp.pdf");
  });

  it("rend la même référence quand rien n'a changé, pour ne rien réécrire", () => {
    const m = memoriserEvenements({}, [ev("2026-11-05")], AUJOURDHUI);
    expect(memoriserEvenements(m, [ev("2026-11-05")], AUJOURDHUI)).toBe(m);
    expect(memoriserEvenements(m, [], AUJOURDHUI)).toBe(m);
    expect(memoriserEvenements(m, [ev("2027-01-30")], AUJOURDHUI)).toBe(m);
  });

  it("ignore ce qui n'a ni titre ni date lisible", () => {
    const m = memoriserEvenements({}, [ev("2026-11-05", { ticker: "" }), ev("pas une date"), null], AUJOURDHUI);
    expect(m).toEqual({});
  });

  it("supporte une mémoire absente ou abîmée", () => {
    expect(memoriserEvenements(null, [ev("2026-11-05")], AUJOURDHUI)["VU.PA"]).toHaveLength(1);
    expect(memoriserEvenements({ "VU.PA": "abîmé" }, [ev("2026-11-05")], AUJOURDHUI)["VU.PA"]).toHaveLength(1);
  });
});

describe("filDe", () => {
  const LIEN = "https://fr.ftp.opendatasoft.com/datadila/INFOFI/ACT/2026/11/cp.pdf";
  const memoire = memoriserEvenements({}, [
    ev("2026-11-05", { type: "Chiffre d'affaires", label: "Chiffre d'affaires T3", lien: LIEN }),
    ev("2026-07-25", { type: "Dividende", label: "Détachement du dividende", fournisseur: "yahoo" }),
  ], AUJOURDHUI);

  it("rend le fil d'un titre, même écrit en minuscules", () => {
    const fil = filDe(memoire, [], "vu.pa");
    expect(fil.map((e) => e.label)).toEqual(["Chiffre d'affaires T3", "Détachement du dividende"]);
    expect(filDe(memoire, [], "AI.PA")).toEqual([]);
  });

  it("rattache à une annonce le résumé fait sur le même document", () => {
    const publications = [{ id: "p1", ticker: "VU.PA", date: "2026-11-06", lien: LIEN, resume: "Activité en hausse." }];
    const fil = filDe(memoire, publications, "VU.PA");
    expect(fil).toHaveLength(2);
    expect(fil[0].publication.resume).toBe("Activité en hausse.");
    expect(fil[1].publication).toBeNull();
  });

  it("garde à part, à sa date, un résumé fait sur un texte collé", () => {
    const publications = [
      { id: "p2", ticker: "vu.pa", date: "2026-09-01", lien: null, resume: "Texte collé." },
      { id: "p3", ticker: "AI.PA", date: "2026-09-02", lien: null, resume: "Autre société." },
    ];
    const fil = filDe(memoire, publications, "VU.PA");
    expect(fil.map((e) => e.date)).toEqual(["2026-11-05", "2026-09-01", "2026-07-25"]);
    expect(fil[1].publication.resume).toBe("Texte collé.");
    expect(fil[1].resumeSeul).toBe(true);
  });

  it("donne une clé stable à chaque annonce", () => {
    expect(cleEvenement({ ticker: "vu.pa", type: "Résultats", date: "2026-11-05" })).toBe("VU.PA|Résultats|2026-11-05");
    const cles = filDe(memoire, [], "VU.PA").map((e) => e.cle);
    expect(new Set(cles).size).toBe(cles.length);
  });
});
