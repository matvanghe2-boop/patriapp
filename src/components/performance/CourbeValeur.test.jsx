/**
 * La courbe de Performance, tracée d'un bloc.
 *
 * Un repère recharts par jour de baisse et un par ordre figeaient l'écran sept
 * à dix secondes sur un téléphone. Les regrouper ne doit rien retirer : ce sont
 * les mêmes jours grisés et les mêmes pastilles.
 */
import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import CourbeValeur from "./CourbeValeur";

const jour = (n) => new Date(Date.UTC(2026, 0, 1 + n)).toISOString().slice(0, 10);
// Deux chutes de plus de 3 % : du 11e au 30e jour, puis du 51e au 60e.
const enBaisse = (i) => (i >= 10 && i < 30) || (i >= 50 && i < 60);
const RELEVES = Array.from({ length: 80 }, (_, i) => ({ date: jour(i), valeur: enBaisse(i) ? 900 : 1000, capital: 800 }));
const OPERATIONS = Array.from({ length: 40 }, (_, i) => ({ id: `o${i}`, date: jour(i * 2), type: i % 3 ? "ACHAT" : "VENTE", asset: `T${i}`, quantity: 1 }));

describe("courbe de Performance", () => {
  const monter = () => render(<CourbeValeur releves={RELEVES} relevesPerf={RELEVES} operations={OPERATIONS} />).container;

  it("grise chaque baisse d'un seul tenant, sur les mêmes jours", () => {
    const zones = [...monter().querySelectorAll(".recharts-reference-area path, .recharts-reference-area rect")];
    expect(zones).toHaveLength(2);
    // Vingt jours, puis dix : la première zone est deux fois plus large.
    const [a, b] = zones.map((z) => z.getBBox?.().width || Number(z.getAttribute("width")));
    expect(a / b).toBeCloseTo(2, 1);
  });

  it("garde une pastille par ordre, sans un repère recharts chacune", () => {
    const page = monter();
    const titres = [...page.querySelectorAll("title")].map((t) => t.textContent);
    for (const op of OPERATIONS) expect(titres.filter((t) => t.endsWith(` ${op.asset}`))).toHaveLength(1);
    expect(page.querySelectorAll(".recharts-reference-dot")).toHaveLength(0);
  });

  it("empile les pastilles dans l'ordre du journal : un dividende noté après n'est pas caché par l'achat du lendemain", () => {
    const operations = [
      { id: "a", date: jour(5), type: "ACHAT", asset: "UN", quantity: 1 },
      { id: "b", date: jour(6), type: "ACHAT", asset: "DEUX", quantity: 1 },
      { id: "c", date: jour(5), type: "ACHAT", asset: "TROIS", quantity: 1 },
      { id: "d", date: jour(4), type: "DIVIDENDE", asset: "QUATRE", amount: 3 },
    ];
    const page = render(<CourbeValeur releves={RELEVES} relevesPerf={RELEVES} operations={operations} />).container;
    const titres = [...page.querySelectorAll("title")].map((t) => t.textContent.split(/ — /)[1]).filter(Boolean);
    expect(titres).toEqual(["Achat UN, TROIS", "Achat DEUX", "Dividende QUATRE"]);
    // Posées sur la courbe, au-dessus de son trait.
    const cercles = [...page.querySelectorAll("title")].map((t) => t.parentElement.querySelector("circle"));
    for (const c of cercles) expect(Number(c.getAttribute("cy"))).toBeGreaterThan(0);
    const trait = page.querySelector(".recharts-area-curve");
    expect(trait.compareDocumentPosition(cercles[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
