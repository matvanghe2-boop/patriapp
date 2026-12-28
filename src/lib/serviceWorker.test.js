import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "node:fs";

/**
 * Le vrai `public/sw.js` : la page gardée pour le hors ligne ne doit jamais
 * réclamer un fragment qui, lui, n'a pas été gardé. L'appli s'ouvrirait vide.
 */
const ORIGINE = "https://exemple.test";
const page = (version) => `<script type="module" src="/assets/${version}.js"></script>`;
/** Une page comme le build la fabrique : elle désigne la liste de tout le code de sa version. */
const pageComplete = (version) => `<meta name="code" content="/assets/code-${version}.json">${page(version)}`;

describe("ouverture par le service worker", () => {
  let ecouteurs, garde, reseau, connexion;

  beforeEach(() => {
    vi.useFakeTimers();
    garde = new Map([["/index.html", page("A")], ["/assets/A.js", "code A"]]);
    const chemin = (r) => new URL(typeof r === "string" ? r : r.url, ORIGINE).pathname;
    const cache = {
      match: async (r) => (garde.has(chemin(r)) ? new Response(garde.get(chemin(r))) : undefined),
      put: async (r, reponse) => void garde.set(chemin(r), await reponse.text()),
      add: async (r) => {
        const reponse = await reseau(chemin(r));
        if (!reponse.ok) throw new TypeError("Request failed");
        await cache.put(r, reponse);
      },
      keys: async () => [...garde.keys()].map((c) => ({ url: ORIGINE + c })),
    };
    connexion = {};
    ecouteurs = {};
    const faux = { addEventListener: (nom, f) => (ecouteurs[nom] = f), location: { origin: ORIGINE }, navigator: { connection: connexion } };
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

  it("réseau rapide : la page gardée s'ouvre quand même tout de suite, la nouvelle au coup suivant", async () => {
    reseau = (c) => apres(50, c === "/" ? page("B") : "code B");
    expect(await demander("/")).toBe(page("A"));
    expect(await demander("/")).toBe(page("B"));
  });

  it("n'attend pas le réseau du tout quand la page est gardée", async () => {
    reseau = () => new Promise(() => {});
    let ouverte = null;
    ecouteurs.fetch({
      request: { method: "GET", url: `${ORIGINE}/`, mode: "navigate" },
      waitUntil: () => {},
      respondWith: (p) => Promise.resolve(p).then(async (r) => (ouverte = await r.text())),
    });
    await vi.advanceTimersByTimeAsync(0);
    expect(ouverte).toBe(page("A"));
  });

  it("relevé d'analyse : le réseau d'abord, la copie gardée seulement hors ligne", async () => {
    garde.set("/analyse/instantane.json", "ancien");
    reseau = () => apres(50, "nouveau");
    expect(await demander("/analyse/instantane.json?v=1", "cors")).toBe("nouveau");
    reseau = horsLigne;
    expect(await demander("/analyse/instantane.json?v=1", "cors")).toBe("nouveau");
    reseau = async () => new Response("panne", { status: 503 });
    expect(await demander("/analyse/instantane.json?v=1", "cors")).toBe("nouveau");
  });

  it("première visite : sans page gardée, celle du réseau", async () => {
    garde.clear();
    reseau = (c) => apres(4000, c === "/" ? page("B") : "code B");
    expect(await demander("/")).toBe(page("B"));
  });

  it("une image ouverte seule n'est ni remplacée par l'appli, ni gardée à sa place", async () => {
    reseau = () => apres(10, "octets de l'image");
    expect(await demander("/icon-512.png")).toBe("octets de l'image");
    expect(garde.get("/index.html")).toBe(page("A"));
  });

  it("ne garde pas une page qui ne cite aucun code : elle s'ouvrirait vide à chaque fois", async () => {
    reseau = () => apres(10, "<p>Maintenance</p>");
    await demander("/");
    expect(garde.get("/index.html")).toBe(page("A"));
  });

  /** Ce que l'application demande : « la page gardée est-elle plus récente que moi ? » */
  async function plusRecenteQue(version, relire = false) {
    let reponse;
    const arriere = [];
    ecouteurs.message({
      data: { type: "PAGE_PLUS_RECENTE", version, relire },
      ports: [{ postMessage: (m) => (reponse = m) }],
      waitUntil: (p) => arriere.push(p),
    });
    await vi.advanceTimersByTimeAsync(10_000);
    await Promise.allSettled(arriere);
    return reponse;
  }

  it("annonce une version plus récente, une fois son code arrivé, sans que ce fichier ait changé", async () => {
    reseau = (c) => apres(50, c === "/" ? page("A") : "code A");
    await demander("/");
    expect(await plusRecenteQue("/assets/A.js")).toBe(false);

    reseau = (c) => apres(3000, c === "/" ? page("B") : "code B");
    ecouteurs.fetch({ request: { method: "GET", url: `${ORIGINE}/`, mode: "navigate" }, waitUntil: () => {}, respondWith: () => {} });
    // Demandé pendant que la nouvelle page arrive : la réponse l'attend.
    expect(await plusRecenteQue("/assets/A.js")).toBe(true);
    expect(await plusRecenteQue("/assets/B.js")).toBe(false);
  });

  /** Le serveur après une mise en ligne : la page B, sa liste, et `codeB` seulement. */
  const serveurB = (codeB) => async (c) => {
    if (c === "/") return new Response(pageComplete("B"));
    if (c === "/assets/code-B.json") return new Response(JSON.stringify(["/assets/B.js", "/assets/Bourse-bbbbbbbb.js", "/assets/Livrets-bbbbbbbb.js"]));
    return codeB.includes(c) ? new Response(`code ${c}`) : new Response("", { status: 404 });
  };
  const TOUT_B = ["/assets/B.js", "/assets/Bourse-bbbbbbbb.js", "/assets/Livrets-bbbbbbbb.js"];

  it("après une mise en ligne, un onglet jamais rouvert s'affiche encore hors ligne", async () => {
    reseau = serveurB(TOUT_B);
    expect(await demander("/")).toBe(page("A"));
    reseau = horsLigne;
    expect(await demander("/")).toBe(pageComplete("B"));
    expect(await demander("/assets/Bourse-bbbbbbbb.js", "cors")).toBe("code /assets/Bourse-bbbbbbbb.js");
  });

  it("garde l'ancienne page tant qu'il manque le code d'un seul onglet", async () => {
    reseau = serveurB(["/assets/B.js", "/assets/Livrets-bbbbbbbb.js"]);
    await demander("/");
    expect(garde.get("/index.html")).toBe(page("A"));
    // Le serveur est complet : la nouvelle passe.
    reseau = serveurB(TOUT_B);
    await demander("/");
    expect(garde.get("/index.html")).toBe(pageComplete("B"));
  });

  it("économie de données : seulement les onglets que l'appareil avait déjà", async () => {
    connexion.saveData = true;
    garde.set("/assets/Bourse-aaaaaaaa.js", "code Bourse A");
    reseau = serveurB(TOUT_B);
    await demander("/");
    expect(garde.get("/index.html")).toBe(pageComplete("B"));
    expect(garde.has("/assets/Bourse-bbbbbbbb.js")).toBe(true);
    expect(garde.has("/assets/Livrets-bbbbbbbb.js")).toBe(false);
  });

  it("annonce une version où seul le style a changé", async () => {
    const [avant, apresStyle] = ["1", "2"].map((v) => `<meta name="code" content="/assets/code-${v}.json">${page("A")}`);
    garde.set("/index.html", avant);
    reseau = async (c) => new Response(c === "/" ? apresStyle : "[]");
    await demander("/");
    expect(await plusRecenteQue("/assets/code-1.json")).toBe(true);
    expect(await plusRecenteQue("/assets/code-2.json")).toBe(false);
  });

  it("relit la page sur demande : une mise en ligne faite pendant que l'appli est ouverte", async () => {
    reseau = serveurB(TOUT_B);
    expect(await plusRecenteQue("/assets/A.js")).toBe(false);
    expect(await plusRecenteQue("/assets/A.js", true)).toBe(true);
  });
});
