import { describe, it, expect, vi, afterEach } from "vitest";
import { render, act } from "@testing-library/react";
import ParTranches from "./ParTranches";

/** Le haut de l'écran d'abord, le reste ensuite, et jamais rien en moins. */
describe("affichage par tranches", () => {
  const blocs = (n) => Array.from({ length: n }, (_, i) => <p key={i}>{`bloc ${i}`}</p>);
  const affiches = (c) => [...c.querySelectorAll("p")].map((p) => p.textContent);

  afterEach(() => {
    vi.unstubAllGlobals();
    delete window.requestIdleCallback;
    window.scrollY = 0;
  });

  function navigateur() {
    vi.stubGlobal("IntersectionObserver", class {});
    const libres = [];
    window.requestIdleCallback = (f) => libres.push(f);
    return async () => {
      const f = libres.shift();
      if (f) await act(async () => f());
      return Boolean(f);
    };
  }

  it("montre la première tranche tout de suite, puis tout le reste, dans l'ordre", async () => {
    const tempsMort = navigateur();
    const { container } = render(<ParTranches premiere={2}>{blocs(5)}</ParTranches>);
    expect(affiches(container)).toEqual(["bloc 0", "bloc 1"]);
    await tempsMort();
    expect(affiches(container)).toHaveLength(3);
    while (await tempsMort());
    expect(affiches(container)).toEqual(["bloc 0", "bloc 1", "bloc 2", "bloc 3", "bloc 4"]);
  });

  it("un élément ajouté après coup apparaît immédiatement", async () => {
    const tempsMort = navigateur();
    const { container, rerender } = render(<ParTranches premiere={2}>{blocs(3)}</ParTranches>);
    while (await tempsMort());
    rerender(<ParTranches premiere={2}>{blocs(9)}</ParTranches>);
    expect(affiches(container)).toHaveLength(9);
  });

  it("rend tout d'un coup sur une page déjà défilée", () => {
    navigateur();
    window.scrollY = 5000;
    const { container } = render(<ParTranches premiere={1}>{blocs(4)}</ParTranches>);
    expect(affiches(container)).toHaveLength(4);
  });

  it.each([["scroll", 40], ["wheel", 0], ["touchmove", 0]])("montre tout dès que l'on descend (%s)", async (geste, y) => {
    navigateur();
    const { container } = render(<ParTranches premiere={1}>{blocs(6)}</ParTranches>);
    window.scrollY = y;
    await act(async () => window.dispatchEvent(new Event(geste)));
    expect(affiches(container)).toHaveLength(6);
  });

  it("le retour en haut d'un changement d'onglet n'est pas une descente", async () => {
    navigateur();
    const { container } = render(<ParTranches premiere={1}>{blocs(6)}</ParTranches>);
    await act(async () => window.dispatchEvent(new Event("scroll")));
    expect(affiches(container)).toHaveLength(1);
  });

  it("n'insiste pas quand l'écran est quitté avant la fin", async () => {
    const tempsMort = navigateur();
    const erreur = vi.spyOn(console, "error").mockImplementation(() => {});
    const { unmount } = render(<ParTranches premiere={1}>{blocs(4)}</ParTranches>);
    unmount();
    while (await tempsMort());
    expect(erreur).not.toHaveBeenCalled();
    erreur.mockRestore();
  });
});
