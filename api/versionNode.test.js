import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// Vercel lit `engines.node`. Avec « >=18.0.0 », il a pris Node 26 tout seul, que
// la CI ne teste pas : le lecteur de PDF n'y lisait plus aucun document
// (2026-12-28), sans qu'un test le voie.
it("la production tourne sur une version de Node testée par la CI", () => {
  const demandee = JSON.parse(readFileSync("package.json", "utf8")).engines.node;
  const matrice = readFileSync(".github/workflows/ci.yml", "utf8").match(/^\s*node: \[(.+)\]/m)[1];
  const testees = [...matrice.matchAll(/"(\d+)"/g)].map((m) => `${m[1]}.x`);
  expect(testees).toContain(demandee);
});
