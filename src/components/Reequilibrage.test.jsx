import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import Reequilibrage from "./Reequilibrage";

const ligne = (id, quantity, pru, poidsCible) => ({ id, ticker: id, name: id, quantity, current_price: 100, pru, poidsCible });
const cout = (envelope) => {
  render(<Reequilibrage bourse={{ envelope, positions: [ligne("A", 60, 80, 50), ligne("B", 40, 100, 50)], operations: [{ type: "ACHAT", fees: 2 }] }} setBourse={() => {}} />);
  return screen.getByRole("group", { name: "Coût du plan" }).textContent.replace(/[\u00a0\u202f]/g, " ");
};

describe("Rééquilibrage — coût du plan", () => {
  it("n'annonce aucun impôt dans un PEA", () => {
    const texte = cout("PEA");
    expect(texte).toMatch(/Coût du plan : 4,00 €/);
    expect(texte).toMatch(/Aucun impôt tant que l'argent reste/);
    expect(texte).toMatch(/apporter 2 000 €/);
  });

  it("compte l'impôt sur un compte-titres", () => {
    // 200 € de plus-value cédée à 31,4 % = 62,80 €, plus deux ordres à 2 €.
    expect(cout("CTO")).toMatch(/Coût du plan : 66,80 €.*62,80 € d'impôt/);
  });
});
