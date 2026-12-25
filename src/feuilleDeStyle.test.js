import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

/**
 * Ce que le premier écran attend comme style.
 *
 * Le navigateur n'affiche rien avant d'avoir lu toute la feuille commune. Le
 * décor d'un écran voyage donc avec son composant (`CartesPositions.css` avec
 * `CartesPositions.jsx`), et n'arrive qu'avec lui.
 */
const SRC = path.resolve(__dirname);
const COMMUNES = ["index.css", "effets.css", "scenes.css"];
const IMPORT = /(?:^|\n)\s*(?:import|export)\s(?:[^"';]*?\sfrom\s*)?["']([^"']+)["']/g;

/** Les feuilles qu'un fichier importe sans attendre, de proche en proche. */
function feuillesDe(entree) {
  const vus = new Set();
  const suivre = (fichier) => {
    if (vus.has(fichier)) return;
    vus.add(fichier);
    if (fichier.endsWith(".css")) return;
    for (const [, cible] of fs.readFileSync(fichier, "utf8").matchAll(IMPORT)) {
      if (!cible.startsWith(".")) continue;
      const base = path.resolve(path.dirname(fichier), cible);
      const trouve = [base, `${base}.js`, `${base}.jsx`, path.join(base, "index.js")].find(
        (f) => fs.existsSync(f) && fs.statSync(f).isFile()
      );
      if (trouve && /\.(jsx?|css)$/.test(trouve)) suivre(trouve);
    }
  };
  suivre(path.join(SRC, entree));
  return [...vus].filter((f) => f.endsWith(".css")).map((f) => path.relative(SRC, f).replaceAll("\\", "/")).sort();
}

const net = (f) => fs.readFileSync(path.join(SRC, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ");

describe("feuille de style du premier écran", () => {
  it("le démarrage n'importe le décor d'aucun écran", () => {
    expect(feuillesDe("main.jsx")).toEqual([...COMMUNES].sort());
  });

  it("l'Accueil n'ajoute que le cadre de ses objets 3D", () => {
    expect(feuillesDe("components/Dashboard.jsx")).toEqual(["components/volume/Volume.css"]);
  });

  it("une classe de décor vit avec son composant, pas dans la feuille commune", () => {
    const dossier = path.join(SRC, "components");
    const deCote = fs.readdirSync(dossier).filter((f) => f.endsWith(".css"));
    expect(deCote.length).toBeGreaterThan(5);
    const classes = (css) => new Set([...css.replace(/\{[^{}]*\}/g, "{}").matchAll(/\.([a-z][\w-]*-[\w-]+)/g)].map((m) => m[1]).filter((c) => !/^(font|ghost)-/.test(c)));
    const communes = classes(COMMUNES.map(net).join("\n"));
    const doubles = deCote.flatMap((f) => [...classes(net(`components/${f}`))].filter((c) => communes.has(c)).map((c) => `${f} : .${c}`));
    expect(doubles).toEqual([]);
  });

  it("les trois feuilles communes ne regrossissent pas en silence", () => {
    // 98 Ko avant le tri du 2026-12-25, 77 après. À relever seulement pour un style que tous les écrans emploient.
    expect(COMMUNES.reduce((s, f) => s + net(f).length, 0)).toBeLessThan(92_000);
  });
});
