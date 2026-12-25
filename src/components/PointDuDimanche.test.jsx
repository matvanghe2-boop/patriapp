/** La carte du dimanche : elle parle le bon jour, floute ses euros et n'appelle personne. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import PointDuDimanche from "./PointDuDimanche";

const props = {
  patrimoineNet: 10300,
  historyPast: [{ date: "2026-12-06", value: 10000 }],
  bourse: { operations: [{ id: "a", type: "DIVIDENDE", asset: "AI.PA", amount: 12.5, date: "2026-12-09" }] },
  livrets: [],
  contracts: [],
  objectifs: [{ id: "o", libelle: "Voyage", cible: 2000, echeance: "2026-12-18" }],
};
const le = (jour) => vi.setSystemTime(new Date(`${jour}T10:00:00`));

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.stubGlobal("fetch", vi.fn());
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("le point du dimanche", () => {
  it("dit la variation, les dividendes et les échéances, montants floutés, sans réseau", () => {
    le("2026-12-13");
    const { container } = render(<PointDuDimanche {...props} />);
    expect(screen.getByText("Le point du dimanche")).toBeInTheDocument();
    expect(container.textContent).toMatch(/3,0\s?%/);
    expect(container.textContent).toMatch(/12,50/);
    expect(container.textContent).toContain("Voyage");

    // Tout euro affiché est dans un élément flouté par le mode discret.
    const parcours = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
    let euros = 0;
    while (parcours.nextNode()) {
      if (!parcours.currentNode.textContent.includes("€")) continue;
      euros += 1;
      expect(parcours.currentNode.parentElement.closest(".ghost-blur"), parcours.currentNode.textContent).not.toBeNull();
    }
    expect(euros).toBe(2);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("n'annonce ni hausse ni baisse quand rien n'a bougé", () => {
    le("2026-12-13");
    const { container } = render(<PointDuDimanche {...props} patrimoineNet={10000.2} />);
    expect(container.textContent).toContain("n'a pas bougé");
    expect(container.textContent).not.toMatch(/\+0|0,0/);
  });

  it("se tait en semaine, et sans rien à dire", () => {
    le("2026-12-16");
    expect(render(<PointDuDimanche {...props} />).container).toBeEmptyDOMElement();
    le("2026-12-13");
    expect(render(<PointDuDimanche patrimoineNet={0} historyPast={[]} bourse={{}} livrets={[]} contracts={[]} objectifs={[]} />).container).toBeEmptyDOMElement();
  });
});
