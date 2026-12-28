import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CRITERES, FAMILLES, SOURCES } from "./catalogue.js";
import { estConseil } from "./redaction.js";

const document = readFileSync("ANALYSE_SPEC.md", "utf8");
const lignes = document.split(/\r?\n/).filter((l) => l.startsWith("|"));

describe("ANALYSE_SPEC.md dit ce que fait le code", () => {
  it("décrit chaque critère : libellé, famille, sens, source et calcul", () => {
    for (const c of CRITERES) {
      const ligne = lignes.find((l) => l.includes(`\`${c.cle}\``));
      expect(ligne, `critère absent du document : ${c.cle}`).toBeTruthy();
      const famille = FAMILLES.find((f) => f.cle === c.famille).libelle;
      for (const attendu of [c.libelle, famille, c.sens === "haut" ? "↑" : "↓", c.source, c.calcul]) expect(ligne, c.cle).toContain(attendu);
    }
  });

  it("décide de chaque connecteur : retenu ou écarté, et pourquoi, sans en oublier un que le code appelle", () => {
    const debut = lignes.findIndex((l) => l.startsWith("| Source | Ce qu'elle donne"));
    const connecteurs = lignes.slice(debut + 2, lignes.findIndex((l) => l.startsWith("| Clé | Critère")));
    expect(connecteurs.length).toBeGreaterThan(10);
    for (const l of connecteurs) {
      const decision = l.split("|")[3].trim();
      // Le verdict seul ne suffit pas : une raison le suit.
      expect(decision, l).toMatch(/^(Retenue|Écartée|Déjà en place)[^|]*\p{L}{3,}[^|]*\p{L}{3,}/u);
    }
    const NOMS = { "yahoo.com": "Yahoo Finance", "amf-france.org": "AMF, base BDIF", "data.gouv.fr": "AMF, data.gouv.fr", "info-financiere.gouv.fr": "info-financiere.gouv.fr", "sec.gov": "SEC EDGAR" };
    const code = ["api/_lib/sources/amf.js", "api/_lib/sources/actualites.js", "scripts/lib/collecte.mjs", "scripts/essai-passe.mjs"].map((f) => readFileSync(f, "utf8")).join("\n");
    for (const [, hote] of code.matchAll(/https:\/\/([a-z0-9.-]+)/g)) {
      const nom = Object.entries(NOMS).find(([fin]) => hote === fin || hote.endsWith(`.${fin}`))?.[1];
      expect(connecteurs.some((l) => nom && l.includes(nom)), `connecteur absent du document : ${hote}`).toBe(true);
    }
  });

  it("ne décrit pas de critère disparu du code", () => {
    const cles = lignes.map((l) => l.match(/^\| `(\w+)`/)?.[1]).filter(Boolean);
    expect(cles.sort()).toEqual(CRITERES.map((c) => c.cle).sort());
  });

  it("donne le verdict de l'essai publié pour chaque famille", () => {
    const essai = JSON.parse(readFileSync("public/analyse/essai.json", "utf8"));
    for (const f of FAMILLES) {
      const ligne = lignes.find((l) => l.startsWith(`| **${f.libelle}**`));
      expect(ligne, f.libelle).toBeTruthy();
      expect(ligne.includes("| démontré |"), f.libelle).toBe(essai.familles[f.cle].verdict === "demontre");
    }
  });
});

describe("catalogue", () => {
  it("chaque critère a une famille et une source connues, et une clé unique", () => {
    expect(new Set(CRITERES.map((c) => c.cle)).size).toBe(CRITERES.length);
    for (const c of CRITERES) {
      expect(FAMILLES.some((f) => f.cle === c.famille), c.cle).toBe(true);
      expect(SOURCES[c.source], c.cle).toBeTruthy();
    }
  });

  it("aucun texte ne conseille d'acheter ni de vendre", () => {
    for (const t of [...CRITERES.flatMap((c) => [c.libelle, c.aide, c.calcul]), ...FAMILLES.flatMap((f) => [f.libelle, f.question])]) expect(estConseil(t), t).toBe(false);
  });
});
