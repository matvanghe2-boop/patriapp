import { describe, expect, it } from "vitest";
import { CLES_CRITERES, CRITERES, FAMILLES } from "./catalogue.js";
import { comparerNotations, direChangement, pointsSaillants, vigilances } from "./diagnostic.js";
import { ajouterReleve, choisirPrecedent, decoderAnalyse, encoderAnalyse, historiqueDe, refusDeReleve, relevesAGarder } from "./instantane.js";
import { construireReference, couverture, lireNote, noterTitre, quantile, rangDans } from "./notation.js";

/** Univers de `n` sociétés : la mesure de la i-ème vaut i pour tous les critères. */
const univers = (n, secteur = "Technology") =>
  Array.from({ length: n }, (_, i) => ({ symbole: `T${i}`, nom: `Titre ${i}`, secteur, verse: true, mesures: Object.fromEntries(CLES_CRITERES.map((c) => [c, i])) }));
const famille = (notation, cle) => notation.find((f) => f.cle === cle);
const critere = (notation, cle) => notation.flatMap((f) => f.criteres).find((c) => c.cle === cle);

describe("rang", () => {
  it("compte les ex æquo pour moitié et reste entre 0 et 100", () => {
    expect(rangDans([1, 2, 2, 3], 2)).toBe(50);
    expect(rangDans([1, 2, 3], 9)).toBe(100);
    expect(rangDans([1, 2, 3], 0)).toBe(0);
    expect(rangDans([], 1)).toBeNull();
    expect(quantile([1, 2, 3, 4], 0.5)).toBe(2.5);
  });

  it("se lit toujours dans le même sens, que le critère se veuille haut ou bas", () => {
    const u = univers(40);
    const n = noterTitre(u[39], construireReference(u));
    expect(critere(n, "roicPct").rang).toBeGreaterThan(95);
    expect(critere(n, "detteNetteSurEbitda").rang).toBeLessThan(5);
    expect(critere(n, "roicPct")).toMatchObject({ valeur: 39, mediane: 19.5, groupe: "secteur", effectif: 40 });
  });
});

describe("donnée absente", () => {
  const u = univers(40);
  const reference = construireReference(u);

  it("est non évaluable : ni bonne ni mauvaise, elle baisse la couverture", () => {
    const plein = noterTitre(u[30], reference);
    const troue = noterTitre({ ...u[30], mesures: { ...u[30].mesures, roicPct: null } }, reference);
    expect(critere(troue, "roicPct")).toMatchObject({ etat: "nonEvaluable", rang: null });
    const reste = famille(plein, "qualite").criteres.filter((c) => c.cle !== "roicPct").map((c) => c.rang);
    expect(famille(troue, "qualite").note).toBeCloseTo(reste.reduce((s, r) => s + r, 0) / reste.length, 6);
    expect(couverture(troue)).toBeLessThan(couverture(plein));
  });

  it("empêche de noter une famille sous la moitié des critères", () => {
    const mesures = { ...u[30].mesures, croissanceCaPct: null, croissanceBpaPct: null, croissanceAttenduePct: null };
    expect(famille(noterTitre({ ...u[30], mesures }, reference), "croissance")).toMatchObject({ note: null, etat: "insuffisante", evalues: 1, applicables: 4 });
  });
});

describe("critère sans objet", () => {
  it("n'abaisse pas la couverture d'une banque", () => {
    const banques = univers(20, "Financial Services");
    const n = noterTitre(banques[10], construireReference(banques));
    expect(critere(n, "altman").etat).toBe("sansObjet");
    expect(couverture(n)).toBe(1);
  });

  it("n'accuse pas une société qui ne verse rien", () => {
    const u = univers(20);
    expect(famille(noterTitre({ ...u[3], verse: false }, construireReference(u)), "dividende")).toMatchObject({ etat: "sansObjet", note: null });
  });

  it("compare à tout l'univers quand le secteur est trop petit", () => {
    const u = [...univers(40), ...univers(5, "Utilities")];
    expect(critere(noterTitre(u[42], construireReference(u)), "roicPct")).toMatchObject({ groupe: "univers", effectif: 45 });
  });
});

describe("instantané et historique", () => {
  it("se relit à l'identique, et ignore une autre version", () => {
    const u = univers(3).map((t) => ({ ...t, industrie: "Logiciels", pays: "France", devise: "EUR" }));
    const relu = decoderAnalyse(JSON.parse(JSON.stringify(encoderAnalyse(u, { genereLe: "2026-12-28" }))));
    expect(relu).toEqual(u);
    expect(decoderAnalyse({ version: 99 })).toEqual([]);
    expect(decoderAnalyse(null)).toEqual([]);
  });

  it("relit les notes passées, une note manquante comprise", () => {
    const notation = FAMILLES.map((f, i) => ({ cle: f.cle, note: i === 2 ? null : 10 * i + 0.4 }));
    let h = ajouterReleve(null, "2026-12-21", new Map([["MC.PA", notation]]));
    h = ajouterReleve(h, "2026-12-28", new Map([["MC.PA", notation.map((f) => ({ ...f, note: 100 }))], ["AI.PA", notation]]));
    h = ajouterReleve(h, "2026-12-28", new Map([["MC.PA", notation.map((f) => ({ ...f, note: 55 }))]]));
    const lu = historiqueDe(h, "MC.PA");
    expect(lu.map((r) => r.date)).toEqual(["2026-12-21", "2026-12-28"]);
    expect(lu[0].notes).toMatchObject({ qualite: 0, solidite: 10, croissance: null, risque: 60 });
    expect(lu[1].notes.qualite).toBe(55);
    expect(historiqueDe(h, "ZZZ")).toEqual([]);
  });

  it("garde huit relevés récents, puis un par mois", () => {
    const dates = Array.from({ length: 60 }, (_, i) => new Date(Date.UTC(2026, 0, 4 + 7 * i)).toISOString().slice(0, 10));
    const gardes = relevesAGarder(dates);
    expect(gardes.slice(-8)).toEqual(dates.slice(-8));
    const anciens = gardes.slice(0, -8).map((d) => d.slice(0, 7));
    expect(new Set(anciens).size).toBe(anciens.length);
  });
});

describe("garde-fous de la collecte", () => {
  const bon = { demandes: 739, retenus: 736, couverture: 0.92, precedents: 735 };

  it("accepte un relevé normal, et le tout premier", () => {
    expect(refusDeReleve(bon)).toBeNull();
    expect(refusDeReleve({ ...bon, precedents: undefined })).toBeNull();
  });

  it("refuse d'écraser quand des titres manquent ou que la source se vide", () => {
    expect(refusDeReleve({ ...bon, retenus: 400 })).toMatch(/400 valeurs lues sur 739/);
    expect(refusDeReleve({ ...bon, retenus: 640 })).toMatch(/contre 735/);
    expect(refusDeReleve({ ...bon, couverture: 0.73 })).toMatch(/73 %/);
    expect(refusDeReleve({ demandes: 0, retenus: 0, couverture: 0 })).not.toBeNull();
  });

  it("garde un relevé de comparaison vieux d'une à cinq semaines", () => {
    const r = (genereLe) => ({ genereLe });
    expect(choisirPrecedent(null, null, "2026-12-28")).toBeNull();
    // Relancer le même jour ne compare pas le relevé à lui-même.
    expect(choisirPrecedent(r("2026-12-01"), r("2026-12-28"), "2026-12-28")).toEqual(r("2026-12-01"));
    expect(choisirPrecedent(r("2026-12-07"), r("2026-12-21"), "2026-12-28")).toEqual(r("2026-12-07"));
    expect(choisirPrecedent(r("2026-11-16"), r("2026-12-21"), "2026-12-28")).toEqual(r("2026-12-21"));
    expect(choisirPrecedent(null, r("2026-12-21"), "2026-12-28")).toEqual(r("2026-12-21"));
  });
});

describe("diagnostic", () => {
  const u = univers(40);
  const reference = construireReference(u);

  it("sort les points forts et faibles", () => {
    const { forts, faibles } = pointsSaillants(noterTitre(u[39], reference));
    expect(forts.length).toBe(4);
    expect(forts.every((c) => c.rang >= 80)).toBe(true);
    expect(faibles.every((c) => c.rang <= 20)).toBe(true);
  });

  it("signale un seuil absolu dépassé, sauf pour un secteur où il ne veut rien dire", () => {
    const mesures = { ...u[20].mesures, altman: 0.4, couvertureDividende: 0.5 };
    const lire = (secteur) => vigilances({ mesures, secteur, notation: noterTitre({ secteur, verse: true, mesures }, reference) }).map((v) => v.cle);
    expect(lire("Technology")).toEqual(expect.arrayContaining(["altman", "couvertureDividende"]));
    expect(lire("Financial Services")).not.toContain("altman");
  });

  it("parle juste quand la couverture est négative", () => {
    const mesures = { ...u[20].mesures, couvertureInterets: -44, couvertureDividende: -2 };
    const textes = vigilances({ mesures, secteur: "Technology", notation: noterTitre({ secteur: "Technology", verse: true, mesures }, reference) }).map((v) => v.texte).join(" ");
    expect(textes).toContain("perd de l'argent avant même");
    expect(textes).toContain("trésorerie libre est négative");
    expect(textes).not.toMatch(/-44|-2,0/);
  });

  it("dit ce qui a changé et pourquoi, et tait le bruit", () => {
    const avant = noterTitre(u[20], reference);
    const apres = noterTitre({ ...u[20], mesures: { ...u[20].mesures, evEbitda: 39, prixActifNet: 30 } }, reference);
    const [c, ...reste] = comparerNotations(avant, apres);
    expect(reste).toEqual([]);
    expect(c).toMatchObject({ famille: "prix", moteur: { cle: "evEbitda", de: 20, vers: 39 } });
    expect(direChangement(c)).toContain("valeur d'entreprise / EBITDA, 20,0× → 39,0×");
    expect(comparerNotations(avant, noterTitre({ ...u[20], mesures: { ...u[20].mesures, evEbitda: 21 } }, reference))).toEqual([]);
  });

  it("ne conseille jamais d'acheter, de vendre ou de garder", () => {
    const interdits = /\b(ach[eè]te|acheter|achat|vend(s|re|ez)|vente à|conserve[rz]?|garde[rz]? (ta|la|cette) ligne|renforce[rz]?|allège[rz]?)\b/i;
    const textes = [
      ...CRITERES.flatMap((c) => [c.libelle, c.calcul, c.aide]),
      ...FAMILLES.flatMap((f) => [f.libelle, f.question]),
      ...[0, 50, 90].map((n) => lireNote(n).libelle),
      ...vigilances({
        mesures: { altman: 0, couvertureInterets: 1, detteNetteSurEbitda: 9, beneish: 0, conversionTresorerie: 0.1, couvertureDividende: 0.1, payoutPct: 200, revisionBpaPct: -50, variationActionsPct: 20, croissanceImplicitePct: 40, croissanceCaPct: 1 },
        secteur: "Technology",
        notation: noterTitre(u[20], reference),
      }).map((v) => v.texte),
    ];
    expect(textes.length).toBeGreaterThan(80);
    expect(textes.filter((t) => interdits.test(t))).toEqual([]);
  });
});
