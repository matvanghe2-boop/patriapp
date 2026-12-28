import { describe, expect, it } from "vitest";
import { CLES_CRITERES, FAMILLES, critereParCle, estApplicable } from "./catalogue.js";
import { direRang, pointsSaillants, vigilances } from "./diagnostic.js";
import { construireReference, noterTitre } from "./notation.js";

const univers = (changer = () => ({})) =>
  Array.from({ length: 40 }, (_, i) => ({ symbole: `T${i}`, secteur: "Technology", verse: true, mesures: { ...Object.fromEntries(CLES_CRITERES.map((c) => [c, i + 1])), ...changer(i) } }));
const critere = (notation, cle) => notation.flatMap((f) => f.criteres).find((c) => c.cle === cle);

describe("points saillants", () => {
  it("un gros rendement n'est pas un point fort quand le dividende n'est pas couvert", () => {
    const l = univers(() => ({ couvertureDividende: 2, payoutPct: 40 }));
    const fragile = { ...l[39], mesures: { ...l[39].mesures, couvertureDividende: 0.2 } };
    const n = noterTitre(fragile, construireReference(l));
    const cles = (alertes) => pointsSaillants(n, 40, alertes).forts.map((p) => p.cle);
    expect(cles([])).toContain("rendementPct");
    const alertes = vigilances({ ...fragile, notation: n });
    expect(alertes.map((a) => a.cle)).toContain("couvertureDividende");
    expect(cles(alertes)).not.toContain("rendementPct");
    expect(cles(alertes)).toContain("roicPct");
  });

  it("ne dit jamais « mieux que 100 % » : la société est elle-même du nombre", () => {
    expect(direRang(100)).toContain("99 %");
    expect(direRang(0)).toContain("99 %");
    expect(direRang(72)).toBe("mieux que 72 % des comparables");
  });
});

it("une valeur égale à la médiane est classée 50, même quand beaucoup de sociétés la partagent", () => {
  // Trois quarts des sociétés à 5 sur 9 : au milieu des ex æquo, le rang tombait à 37.
  const l = univers((i) => ({ piotroski: i < 30 ? 5 : 8 }));
  expect(critere(noterTitre(l[0], construireReference(l)).map((f) => f), "piotroski")).toMatchObject({ valeur: 5, mediane: 5, rang: 50 });
});

it("les marges d'une foncière sont écartées : les réévaluations d'immeubles les faussent", () => {
  for (const cle of ["margeOperationnellePct", "instabiliteMargePts"]) {
    expect(estApplicable(critereParCle(cle), "Real Estate"), cle).toBe(false);
    expect(estApplicable(critereParCle(cle), "Technology"), cle).toBe(true);
  }
});

it("chaque question se répond par oui quand la note est haute", () => {
  const q = Object.fromEntries(FAMILLES.map((f) => [f.cle, f.question]));
  expect(q.prix).not.toMatch(/chère/);
  expect(q.risque).not.toMatch(/secoue/);
});
