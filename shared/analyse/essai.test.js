import { describe, expect, it } from "vitest";
import { bilanTrimestres, correlationDeRang, ecartQuintiles, verdict } from "./essai.js";

const suite = (n, f) => Array.from({ length: n }, (_, i) => f(i));
// Suite pseudo-aléatoire fixe : le test doit donner le même verdict à chaque fois.
const alea = (graine) => () => ((graine = (graine * 1103515245 + 12345) % 2147483648) / 2147483648);

describe("essai sur le passé", () => {
  it("mesure un lien parfait, inverse ou absent", () => {
    const x = suite(50, (i) => i);
    expect(correlationDeRang(x, x.map((v) => v ** 3))).toBeCloseTo(1, 9);
    expect(correlationDeRang(x, x.map((v) => -v))).toBeCloseTo(-1, 9);
    expect(correlationDeRang([1, 1, 1], [1, 2, 3])).toBeNull();
    expect(ecartQuintiles(x, x)).toBe(40);
    expect(ecartQuintiles([1, 2, 3], [1, 2, 3])).toBeNull();
  });

  it("retrouve un effet vrai et n'en invente pas sur du hasard", () => {
    const h = alea(7);
    const trimestres = (effet) =>
      suite(48, () => {
        const notes = suite(300, h);
        return correlationDeRang(notes, notes.map((n) => effet * n + h()));
      });
    expect(verdict(bilanTrimestres(trimestres(0.3)))).toBe("demontre");
    expect(verdict(bilanTrimestres(trimestres(-0.3)))).toBe("inverse");
    expect(verdict(bilanTrimestres(trimestres(0)))).toBe("nonDemontre");
  });

  it("ne dit pas « démontré » quand l'écart contredit le lien", () => {
    const bilan = { moyenne: 0.02, t: 2.4 };
    expect(verdict(bilan, 0.01)).toBe("demontre");
    expect(verdict(bilan, -0.01)).toBe("nonDemontre");
  });

  it("ne conclut rien de trop peu de trimestres", () => {
    expect(verdict(bilanTrimestres([0.5, 0.5, 0.5]))).toBe("nonTeste");
  });
});
