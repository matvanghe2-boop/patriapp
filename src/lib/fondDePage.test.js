import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { THEME_IDS, theme } from "./themes";

const RACINE = join(dirname(fileURLToPath(import.meta.url)), "..");
const lire = (f) => readFileSync(join(RACINE, f), "utf8");
const css = lire("index.css").replace(/\/\*[\s\S]*?\*\//g, "");
const regle = (selecteur) => css.split(`${selecteur} {`)[1]?.split("}")[0] ?? "";

describe("fond de page", () => {
  it("glisse d'une teinte à l'autre en 300 ms, et saute si le mouvement est réduit", () => {
    expect(css).toMatch(/@property --fond-1 \{ syntax: "<color>"/);
    expect(regle(".fond-page::before")).toMatch(/transition: --fond-1 300ms ease, --fond-2 300ms ease/);
    expect(regle(`:root[data-mouvement="reduit"] .fond-page::before`)).toMatch(/transition: none/);
  });

  it("est peint une fois sur un calque collant, jamais repeint au défilement", () => {
    expect(regle(".fond-page::before")).toMatch(/position: sticky/);
    expect(css).not.toMatch(/background-attachment:\s*fixed/);
  });

  it("chaque onglet a sa propre teinte", () => {
    const h = THEME_IDS.map((id) => css.match(new RegExp(`\\.teinte-${id}\\s*\\{ --teinte-h: (\\d+)`))?.[1]);
    expect(new Set(h).size).toBe(THEME_IDS.length);
    expect(h).not.toContain(undefined);
  });
});

describe("halos", () => {
  it("sont un dégradé, sans aucun flou à calculer", () => {
    const composant = lire("components/ui.jsx").split("function PageGlow")[1].split("\n}")[0];
    expect(composant).not.toMatch(/blur/);
    expect(theme("violet").glow).toBe("teinte-violet halos");
    expect(regle(".halos").match(/radial-gradient/g)).toHaveLength(2);
    expect(regle(".halos")).not.toMatch(/filter/);
  });
});
