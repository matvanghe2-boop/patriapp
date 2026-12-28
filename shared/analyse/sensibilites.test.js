import { describe, expect, it } from "vitest";
import { FACTEURS, regression, sensibilites } from "./sensibilites.js";

let graine = 11;
const alea = () => ((graine = (graine * 1103515245 + 12345) % 2147483648) / 2147483648 - 0.5) * 0.04;
const semaines = 150;
const dates = Array.from({ length: semaines + 1 }, (_, i) => new Date(Date.UTC(2024, 0, 5 + 7 * i)).toISOString().slice(0, 10));
const serie = (r) => { let p = 100; return dates.map((date, i) => ({ date, close: i ? (p *= 1 + r[i - 1]) : p })); };
const tirage = () => Array.from({ length: semaines }, alea);

describe("sensibilités du portefeuille", () => {
  const [a, b, eurusd, obligations] = [tirage(), tirage(), tirage(), tirage()];
  const facteurs = { "^GSPC": serie(a), "^STOXX": serie(b), "EURUSD=X": serie(eurusd), "IEGA.AS": serie(obligations) };
  const actions = a.map((v, i) => (v + b[i]) / 2);
  const dollar = eurusd.map((v) => 1 / (1 + v) - 1);
  const ligne = (poids, f) => ({ ticker: "X", poids, serie: serie(actions.map((_, i) => f(i) + alea() / 20)) });

  it("retrouve les effets qui ont servi à fabriquer les cours", () => {
    const r = sensibilites([ligne(3, (i) => 1.2 * actions[i]), ligne(1, (i) => 0.8 * dollar[i])], facteurs);
    const parCle = Object.fromEntries(r.facteurs.map((f) => [f.cle, f]));
    // Trois quarts à 1,2 ; un quart à 0,8.
    expect(parCle.actions.sensibilite).toBeCloseTo(0.9, 1);
    expect(parCle.actions.effetPct).toBeCloseTo(-9, 0);
    expect(parCle.dollar.sensibilite).toBeCloseTo(0.2, 1);
    expect(parCle.taux.net).toBe(false);
    expect(r.r2).toBeGreaterThan(0.95);
  });

  it("convertit en euros une ligne cotée en dollars : la baisse du dollar la touche en entier", () => {
    const us = (devise) => ({ ticker: "SPY", poids: 1, devise, serie: serie(actions) });
    const dollarDe = (l, f = facteurs) => sensibilites([l], f)?.facteurs.find((x) => x.cle === "dollar");
    expect(dollarDe(us("USD"))).toMatchObject({ net: true });
    expect(dollarDe(us("USD")).effetPct).toBeCloseTo(-10, 0);
    expect(Math.abs(dollarDe(us("EUR")).effetPct)).toBeLessThan(0.5);
    // Une devise sans cours de change ne se traite pas comme de l'euro.
    expect(dollarDe(us("DKK"))).toBeUndefined();
    expect(dollarDe(us("DKK"), { ...facteurs, "EURDKK=X": serie(eurusd.map(() => 0)) }).effetPct).toBeCloseTo(0, 0);
  });

  it("met Paris et New York dans la même semaine : Yahoo date l'une du dimanche, l'autre du lundi", () => {
    const decaler = (s, jours) => s.map((p) => ({ ...p, date: new Date(Date.parse(p.date) + jours * 86400000).toISOString().slice(0, 10) }));
    // Les séries d'essai tombent le vendredi : +3 donne le lundi, +2 le dimanche.
    const lundi = Object.fromEntries(Object.entries(facteurs).map(([k, s]) => [k, decaler(s, 3)]));
    const paris = { ticker: "CW8.PA", poids: 1, serie: decaler(serie(actions), 2) };
    expect(new Date(paris.serie[0].date).getUTCDay()).toBe(0);
    expect(new Date(lundi["^GSPC"][0].date).getUTCDay()).toBe(1);
    const r = sensibilites([paris], lundi);
    expect(r.r2).toBeGreaterThan(0.99);
    expect(r.facteurs[0].sensibilite).toBeCloseTo(1, 2);
  });

  it("se tait sans assez de semaines, sans facteur ou sans poids", () => {
    const courte = { ticker: "Y", poids: 1, serie: serie(a).slice(-30) };
    expect(sensibilites([courte], facteurs)).toBeNull();
    expect(sensibilites([ligne(1, (i) => a[i])], { ...facteurs, "IEGA.AS": [] })).toBeNull();
    expect(sensibilites([], facteurs)).toBeNull();
  });

  it("refuse deux facteurs identiques au lieu d'inventer un partage", () => {
    expect(regression([1, 2, 3, 4, 5, 6], [1, 2, 3, 4, 5, 6].map((v) => [v, v]))).toBeNull();
    expect(FACTEURS).toHaveLength(3);
  });
});
