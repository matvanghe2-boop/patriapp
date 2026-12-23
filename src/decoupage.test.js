import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

/**
 * Ce que l'ouverture télécharge.
 *
 * recharts pèse plus que tout le reste réuni. Un seul `import` statique
 * quelque part, et l'application l'attend de nouveau avant d'afficher quoi que
 * ce soit : rien ne le montrerait, sinon une ouverture plus lente.
 */
const SRC = path.resolve(__dirname);
const IMPORT = /(?:^|\n)\s*(?:import|export)\s(?:[^"';]*?\sfrom\s*)?["']([^"']+)["']/g;

function trouver(depuis, cible) {
  const base = path.resolve(path.dirname(depuis), cible);
  return [base, `${base}.js`, `${base}.jsx`, path.join(base, "index.js")].find(
    (f) => fs.existsSync(f) && fs.statSync(f).isFile()
  );
}

/** Tout ce qu'un fichier importe sans attendre, de proche en proche. */
function imports(entree) {
  const vus = new Set();
  const paquets = new Set();
  const suivre = (fichier) => {
    if (!fichier || vus.has(fichier) || !/\.jsx?$/.test(fichier)) return;
    vus.add(fichier);
    for (const [, cible] of fs.readFileSync(fichier, "utf8").matchAll(IMPORT)) {
      if (cible.startsWith(".")) suivre(trouver(fichier, cible));
      else paquets.add(cible);
    }
  };
  suivre(path.join(SRC, entree));
  return { paquets, fichiers: [...vus].map((f) => path.relative(SRC, f).replaceAll("\\", "/")) };
}

describe("découpage du code", () => {
  it("suit bien les imports", () => {
    expect(imports("main.jsx").fichiers).toContain("lib/PatrimoineContext.jsx");
    expect(imports("components/graphes/GraphePatrimoine.jsx").paquets).toContain("recharts");
  });

  it.each(["main.jsx", "components/Dashboard.jsx"])("%s n'attend ni recharts ni three", (entree) => {
    const { paquets } = imports(entree);
    expect([...paquets].filter((p) => /^(recharts|three)/.test(p))).toEqual([]);
  });

  it("le démarrage n'attend le code d'aucun onglet", () => {
    const onglets = ["Dashboard", "CompteCourant", "Livrets", "Bourse", "Simulation", "StrategieLogs", "Abonnements", "Badges"];
    const { fichiers } = imports("main.jsx");
    expect(onglets.filter((o) => fichiers.includes(`components/${o}.jsx`))).toEqual([]);
  });
});
