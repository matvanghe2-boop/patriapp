import { describe, it, expect } from "vitest";
import {
  coucher, ecart, etapeMaison, lingotsDuCoffre, niveauSable, niveauxSablier, posesBalance, rayonSablier,
} from "./rendus";

describe("coffre", () => {
  it("un lingot par tranche, trente au plus, les plus proches dessinés en dernier", () => {
    expect(lingotsDuCoffre(0)).toEqual([]);
    expect(lingotsDuCoffre(22_000)).toHaveLength(22);
    for (const total of [1, 999, 31_000, 1e6]) {
      const n = lingotsDuCoffre(total).length;
      expect(n).toBeGreaterThan(0);
      expect(n).toBeLessThanOrEqual(30);
    }
    const z = lingotsDuCoffre(30_000).map((p) => p[2]);
    expect(z).toEqual([...z].sort((a, b) => a - b));
  });
});

describe("balance", () => {
  it("chaque plateau porte sa part, jamais vide quand la poche existe", () => {
    expect(posesBalance(0).pieces).toHaveLength(0);
    expect(posesBalance(100).lingots).toHaveLength(0);
    expect(posesBalance(1).pieces).toHaveLength(1);
    expect(posesBalance(40).lingots).toHaveLength(5);
    const { pieces } = posesBalance(99);
    expect(pieces).toHaveLength(48);
    expect(new Set(pieces.map((p) => `${p.x} ${p.y} ${p.z}`)).size).toBe(48);
  });
});

describe("sablier", () => {
  const SERIE = [
    { total: 1000, versed: 1000 },
    { total: 2200, versed: 2000 },
    { total: 4000, versed: 3000 },
  ];
  const volume = (y) => {
    let s = 0;
    for (let x = -1.5; x < y; x += 0.001) s += rayonSablier(x) ** 2;
    return s;
  };

  it("la hauteur suit le volume, pas la distance", () => {
    expect(niveauSable(0)).toBe(-1.5);
    expect(niveauSable(1)).toBeCloseTo(0, 6);
    expect(volume(niveauSable(0.5)) / volume(0)).toBeCloseTo(0.5, 1);
  });

  it("le versé dessous, le gagné dessus, et la réserve se vide avec les années", () => {
    const debut = niveauxSablier(SERIE, 0);
    const fin = niveauxSablier(SERIE, 2);
    expect(debut.gagne).toBe(debut.verse);
    expect(fin.gagne).toBeGreaterThan(fin.verse);
    expect(volume(fin.verse) / volume(fin.gagne)).toBeCloseTo(3 / 4, 1);
    expect(debut.reserve).toBeCloseTo(1.5, 5);
    expect(fin.reserve).toBeLessThan(debut.reserve);
  });

  it("en pertes, il n'y a que du bleu, à la hauteur de ce qui reste", () => {
    const n = niveauxSablier([{ total: 1000, versed: 1000 }, { total: 500, versed: 2000 }], 1);
    expect(n.gagne).toBe(n.verse);
  });
});

describe("maison", () => {
  it("la dernière étape attend le dernier euro", () => {
    expect(etapeMaison(0, 12)).toBe(0);
    expect(etapeMaison(0.5, 12)).toBe(6);
    expect(etapeMaison(0.999, 12)).toBe(11);
    expect(etapeMaison(1, 12)).toBe(12);
  });
});

describe("place à l'écran", () => {
  it("monter un objet le monte à l'image, et le texte tombe sur les coins de la face", () => {
    expect(ecart([0, 1, 0], [0.1, 0, 0, 0.2, 0])[1]).toBeCloseTo(-0.2);
    const [a, b, c, d, e, f] = coucher([[0.1, 0.2], [0.5, 0.3], [0.5, 0.7], [0.1, 0.6]], 120, 36, [1000, 500]);
    expect([e, f]).toEqual([100, 100]);
    expect([a * 120 + e, b * 120 + f]).toEqual([500, 150]);
    expect([c * 36 + e, d * 36 + f].map(Math.round)).toEqual([100, 300]);
  });
});
