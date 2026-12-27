import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DECORS, REPOS_MS, calmerLeDecor, defilementEnCours, surveillerDecor } from "./decorCalme";

const RACINE = join(dirname(fileURLToPath(import.meta.url)), "..");
let arreter;
let observes;
let signaler;

beforeEach(() => {
  vi.useFakeTimers();
  observes = new Set();
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(rappel) {
        signaler = (el, isIntersecting) => rappel([{ target: el, isIntersecting }]);
      }
      observe(el) {
        observes.add(el);
      }
      unobserve(el) {
        observes.delete(el);
      }
      disconnect() {}
    }
  );
  document.body.innerHTML = `<div class="fond-vivant"></div><div class="jauge-matelas"></div><div class="carte"></div>`;
  arreter = surveillerDecor();
});

afterEach(() => {
  arreter();
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const suspendus = () => [...document.querySelectorAll("[data-suspendu]")].map((e) => e.className);
const defiler = () => window.dispatchEvent(new Event("scroll"));

describe("le décor se tait", () => {
  it("se suspend pendant le défilement, puis reprend", () => {
    expect(suspendus()).toEqual([]);
    defiler();
    expect(defilementEnCours()).toBe(true);
    expect(suspendus()).toEqual(["fond-vivant", "jauge-matelas"]);

    vi.advanceTimersByTime(REPOS_MS - 1);
    defiler();
    vi.advanceTimersByTime(REPOS_MS - 1);
    expect(suspendus()).toHaveLength(2);

    vi.advanceTimersByTime(1);
    expect(defilementEnCours()).toBe(false);
    expect(suspendus()).toEqual([]);
  });

  it("se suspend aussi pendant qu'un curseur bouge, sauf celui qui pilote l'objet 3D", () => {
    document.body.insertAdjacentHTML("beforeend", `<input type="range" id="a"><div class="volume-curseur"><input type="range" id="b"></div><input id="c">`);
    const bouger = (id) => document.getElementById(id).dispatchEvent(new Event("input", { bubbles: true }));
    bouger("b");
    bouger("c");
    expect(defilementEnCours()).toBe(false);
    bouger("a");
    expect(defilementEnCours()).toBe(true);
    vi.advanceTimersByTime(REPOS_MS);
    expect(defilementEnCours()).toBe(false);
  });

  it("se suspend à la demande, le temps que les montants se masquent", () => {
    calmerLeDecor();
    expect(defilementEnCours()).toBe(true);
    vi.advanceTimersByTime(REPOS_MS);
    expect(defilementEnCours()).toBe(false);
  });

  it("reste suspendu hors de l'écran, même au repos", () => {
    const jauge = document.querySelector(".jauge-matelas");
    signaler(jauge, false);
    expect(suspendus()).toEqual(["jauge-matelas"]);
    defiler();
    vi.advanceTimersByTime(REPOS_MS);
    expect(suspendus()).toEqual(["jauge-matelas"]);
    signaler(jauge, true);
    expect(suspendus()).toEqual([]);
  });

  // Écrits en toutes lettres : en retirer un de DECORS doit faire échouer son test.
  const TOUS = [
    ".fond-vivant", ".jauge-matelas", ".medaille", ".bandeau-indice", ".compte-a-rebours",
    ".signal-marche", ".carte-position[data-holo]", ".rubans-flux",
  ];
  it.each(TOUS)("%s : figé pendant le défilement et hors de l'écran, puis repris", async (selecteur) => {
    const el = document.createElement("div");
    el.className = selecteur.match(/^\.([\w-]+)/)[1];
    if (selecteur.includes("[data-holo]")) el.setAttribute("data-holo", "");
    document.body.append(el);
    // Le fond suit l'écran, on ne le surveille pas : c'est le défilement qui dit s'il est inscrit.
    const toujoursVu = selecteur === ".fond-vivant";
    if (toujoursVu) await vi.advanceTimersByTimeAsync(0);
    else await vi.waitFor(() => expect(observes.has(el)).toBe(true));
    const fige = () => el.hasAttribute("data-suspendu");

    expect(fige()).toBe(false);
    defiler();
    expect(fige()).toBe(true);
    vi.advanceTimersByTime(REPOS_MS);
    expect(fige()).toBe(false);
    if (toujoursVu) return;

    signaler(el, false);
    expect(fige()).toBe(true);
    signaler(el, true);
    expect(fige()).toBe(false);
  });

  it("ne connaît pas d'autre décor que ceux-là", () => {
    expect(DECORS.split(", ").sort()).toEqual([...TOUS].sort());
  });

  it("prend en charge un décor arrivé plus tard, et oublie celui qui part", async () => {
    const bandeau = Object.assign(document.createElement("div"), { className: "bandeau-indice" });
    document.body.append(bandeau);
    await vi.waitFor(() => expect(observes.has(bandeau)).toBe(true));
    bandeau.remove();
    await vi.waitFor(() => expect(observes.has(bandeau)).toBe(false));
  });
});

describe("la feuille de style", () => {
  /** Règles qui lancent une animation sans fin, dans tout `src/`. */
  const feuilles = readdirSync(RACINE, { recursive: true })
    .map(String)
    .filter((f) => f.endsWith(".css"))
    .map((f) => readFileSync(join(RACINE, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, ""));

  it("met en pause tout ce qui porte data-suspendu", () => {
    expect(feuilles.join("\n")).toMatch(/\[data-suspendu\][^{]*\{\s*animation-play-state: paused !important;\s*\}/);
  });

  it("ne laisse aucune boucle hors des décors connus", () => {
    // Le squelette de chargement disparaît de lui-même : il n'est pas un décor.
    const connues = /fond-|bulle|jauge|medaille|bandeau|car-case|compte-a-rebours|signal|carte-position|ruban|skeleton/;
    const boucles = feuilles.flatMap((css) =>
      [...css.matchAll(/([^{}]+)\{[^{}]*animation:[^;{}]*\binfinite\b[^{}]*\}/g)].map((m) => m[1].trim())
    );
    expect(boucles.length).toBeGreaterThan(8);
    expect(boucles.filter((s) => !connues.test(s))).toEqual([]);
    expect(DECORS).toContain(".fond-vivant");
  });
});

describe("les travaux d'arrière-plan", () => {
  it("attendent la fin du défilement", async () => {
    const { quandLibre } = await import("./tempsMort");
    const travail = vi.fn();
    defiler();
    quandLibre(travail);
    vi.advanceTimersByTime(REPOS_MS - 20);
    expect(travail).not.toHaveBeenCalled();
    vi.advanceTimersByTime(REPOS_MS * 3);
    expect(travail).toHaveBeenCalledTimes(1);
  });
});
