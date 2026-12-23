import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "node:fs";

/**
 * Le vrai `public/sw.js` : la page gardée pour le hors ligne ne doit jamais
 * réclamer un fragment qui, lui, n'a pas été gardé. L'appli s'ouvrirait vide.
 */
const ORIGINE = "https://exemple.test";
const page = (version) => `<script type="module" src="/assets/${version}.js"></script>`;

describe("ouverture par le service worker", () => {
  let ecouteurs, garde, reseau;

  beforeEach(() => {
    vi.useFakeTimers();
    garde = new Map([["/index.html", page("A")], ["/assets/A.js", "code A"]]);
    const chemin = (r) => new URL(typeof r === "string" ? r : r.url, ORIGINE).pathname;
    const cache = {
      match: async (r) => (garde.has(chemin(r)) ? new Response(garde.get(chemin(r))) : undefined),
      put: async (r, reponse) => void garde.set(chemin(r), await reponse.text()),
      add: async (r) => cache.put(r, await reseau(chemin(r))),
    };
    ecouteurs = {};
    const faux = { addEventListener: (nom, f) => (ecouteurs[nom] = f), location: { origin: ORIGINE } };
    new Function("self", "caches", "fetch", fs.readFileSync("public/sw.js", "utf8"))(
      faux,
      { open: async () => cache, match: cache.match },
      (r) => reseau(chemin(r))
    );
  });
  afterEach(() => vi.useRealTimers());

  /** Demande une adresse, laisse passer dix secondes, travail d'arrière-plan compris. */
  async function demander(adresse, mode = "navigate") {
    let reponse;
    const arriere = [];
    ecouteurs.fetch({
      request: { method: "GET", url: ORIGINE + adresse, mode },
      waitUntil: (p) => arriere.push(p),
      respondWith: (p) => (reponse = Promise.resolve(p).then((r) => (r.type === "error" ? null : r.text()), () => null)),
    });
    await vi.advanceTimersByTimeAsync(10_000);
    await Promise.allSettled(arriere);
    return reponse;
  }
  const apres = (ms, texte) => new Promise((r) => setTimeout(() => r(new Response(texte)), ms));
  const horsLigne = async () => {
    throw new TypeError("Failed to fetch");
  };

  it("réseau trop lent : la page gardée s'ouvre, et la nouvelle s'ouvrira ensuite hors ligne, code compris", async () => {
    reseau = (c) => (c === "/" ? apres(5000, page("B")) : apres(10, "code B"));
    expect(await demander("/")).toBe(page("A"));
    reseau = horsLigne;
    expect(await demander("/")).toBe(page("B"));
    expect(await demander("/assets/B.js", "cors")).toBe("code B");
  });

  it("garde l'ancienne page tant que le code de la nouvelle n'est pas arrivé", async () => {
    reseau = (c) => (c === "/" ? apres(5000, page("B")) : horsLigne());
    await demander("/");
    reseau = horsLigne;
    expect(await demander("/")).toBe(page("A"));
    expect(await demander("/assets/A.js", "cors")).toBe("code A");
  });

  it("réseau rapide : la nouvelle version s'affiche tout de suite", async () => {
    reseau = (c) => apres(50, c === "/" ? page("B") : "code B");
    expect(await demander("/")).toBe(page("B"));
  });
});
