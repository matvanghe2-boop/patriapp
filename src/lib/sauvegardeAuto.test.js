import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  COPIES_MAX, effacerCopies, garderCopie, listerCopies, reglerTelechargementHebdo, sauvegardeDeLaSemaine,
} from "./sauvegardeAuto";

/** IndexedDB réduite à ce qu'utilise le module : un magasin clé → valeur. */
function fausseBase() {
  const magasin = new Map();
  const requete = (result) => ({ result });
  const base = {
    transaction: () => {
      const t = {
        objectStore: () => ({
          get: (k) => requete(magasin.get(k)),
          put: (v, k) => (magasin.set(k, structuredClone(v)), requete(k)),
          delete: (k) => (magasin.delete(k), requete()),
        }),
      };
      queueMicrotask(() => t.oncomplete?.());
      return t;
    },
  };
  return { open: () => { const r = { result: base }; queueMicrotask(() => r.onsuccess?.()); return r; } };
}

const DONNEES = { bourse: { operations: [{ id: "1" }] } };
const ordinateur = (oui) => vi.stubGlobal("matchMedia", () => ({ matches: oui }));
let clics;

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("indexedDB", fausseBase());
  ordinateur(true);
  clics = [];
  URL.createObjectURL = () => "blob:x";
  URL.revokeObjectURL = () => {};
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function () { clics.push(this.download); });
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.useRealTimers(); });

const ouvrir = (jour, donnees = DONNEES) => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(`${jour}T12:00:00`) });
  return sauvegardeDeLaSemaine(() => donnees);
};

describe("sauvegarde hebdomadaire", () => {
  it("télécharge le fichier une fois par semaine, sans rien demander", async () => {
    expect(await ouvrir("2026-12-22")).toEqual({ issue: "telechargement", nom: "patrium-sauvegarde-2026-12-22.json" });
    expect((await ouvrir("2026-12-28")).issue).toBe("rien");
    expect((await ouvrir("2026-12-29")).issue).toBe("telechargement");
    expect(clics).toHaveLength(2);
    expect((await listerCopies()).map((c) => c.date.slice(0, 10))).toEqual(["2026-12-29", "2026-12-22"]);
  });

  it("ne télécharge ni sans données, ni sur téléphone, ni si on l'a arrêtée", async () => {
    expect((await ouvrir("2026-12-22", { livrets: [] })).issue).toBe("rien");
    ordinateur(false);
    expect((await ouvrir("2026-12-22")).issue).toBe("rien");
    // Le téléphone garde quand même sa copie interne.
    expect(await listerCopies()).toHaveLength(1);
    ordinateur(true);
    reglerTelechargementHebdo(false);
    expect((await ouvrir("2026-12-22")).issue).toBe("rien");
    expect(clics).toEqual([]);
  });
});

describe("copies internes", () => {
  it("garde les plus récentes, avec leur raison, et s'efface", async () => {
    for (let i = 0; i < COPIES_MAX + 3; i++) await garderCopie(`geste ${i}`, DONNEES);
    const copies = await listerCopies();
    expect(copies).toHaveLength(COPIES_MAX);
    expect(copies[0]).toMatchObject({ raison: `geste ${COPIES_MAX + 2}`, donnees: DONNEES });
    await effacerCopies();
    expect(await listerCopies()).toEqual([]);
  });

  it("ne bloque pas le geste quand le navigateur refuse le stockage", async () => {
    vi.stubGlobal("indexedDB", { open: () => { throw new Error("refusé"); } });
    expect(await garderCopie("avant", DONNEES)).toBe(false);
    expect(await listerCopies()).toEqual([]);
  });
});
