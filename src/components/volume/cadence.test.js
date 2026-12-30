import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";
import { MOIS, VEILLE, eveille, imageDue } from "./cadence";

const vue = (plus) => ({ eveil: 0, actif: 0, prise: false, but: null, vitesse: 0, ...plus });

describe("cadence de la 3D directe", () => {
  it("dessine 30 fois par seconde sur un écran à 60 ou 120 Hz, et à chaque image sous le doigt", () => {
    for (const hz of [60, 120]) {
      const compter = (prise) => {
        let [n, avant] = [0, 0];
        for (let i = 1; i <= hz; i++) {
          const t = (i * 1000) / hz;
          if (imageDue(t - avant, prise)) [n, avant] = [n + 1, t];
        }
        return n;
      };
      expect(compter(false)).toBe(30);
      expect(compter(true)).toBe(hz);
    }
  });

  it("s'endort après quelques secondes sans geste", () => {
    expect(VEILLE).toBeLessThanOrEqual(8);
    expect(eveille(vue({ eveil: 0.1 }))).toBe(true);
    expect(eveille(vue())).toBe(false);
    expect(eveille(vue({ prise: true }))).toBe(true);
    expect(eveille(vue({ but: 1 }))).toBe(true);
  });

  it("le mois des planètes défile en quelques secondes, puis elles se reposent", () => {
    expect(MOIS.pause + 31 / MOIS.joursParSeconde).toBeLessThanOrEqual(8);
    const planetes = readFileSync("src/components/volume/scenes/reperes.js", "utf8");
    expect(planetes).toMatch(/import \{ MOIS \} from "\.\.\/cadence"/);
    expect(planetes).toMatch(/parcouru < nbJours/);
  });

  it("le moteur suit ces règles, et une page qui se redessine sans rien changer ne réveille pas l'objet", () => {
    const moteur = readFileSync("src/components/volume/moteur.js", "utf8");
    expect(moteur).toMatch(/if \(!imageDue\(/);
    expect(moteur).toMatch(/\|\| eveille\(v\)/);
    expect(moteur).toMatch(/if \(trace !== v\.trace\) v\.veiller\(\)/);
  });
});
