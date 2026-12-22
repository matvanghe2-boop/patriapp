import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "node:fs";
import { deposerAlertes, programmerVerification } from "./alertesFermees";

const ALERTE = { id: "a", ticker: "AI.PA", nom: "Air Liquide", seuil: 150, sens: "sous", active: true, acquittee: false };

/** Le vrai `public/sw.js`, avec un faux navigateur autour. */
function reveiller(cours) {
  const ecouteurs = {};
  const notifs = [];
  const faux = {
    addEventListener: (nom, f) => (ecouteurs[nom] = f),
    registration: { showNotification: async (titre, options) => notifs.push(options) },
    location: { origin: "https://exemple.test" },
  };
  const appels = [];
  const reseau = async (url) => {
    appels.push(url);
    return cours == null ? { ok: false } : { ok: true, json: async () => [{ symbol: "AI.PA", ok: true, price: cours }] };
  };
  new Function("self", "caches", "fetch", fs.readFileSync("public/sw.js", "utf8"))(faux, globalThis.caches, reseau);
  let fini;
  ecouteurs.periodicsync({ tag: "alertes-cours", waitUntil: (p) => (fini = p) });
  return fini.then(() => ({ notifs, appels }));
}

beforeEach(() => {
  const depots = new Map();
  vi.stubGlobal("caches", {
    open: async () => ({
      match: async (cle) => (depots.has(cle) ? new Response(depots.get(cle)) : undefined),
      put: async (cle, reponse) => depots.set(cle, await reponse.text()),
    }),
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("alertes de cours, appli fermée", () => {
  it("prévient une fois quand le seuil est franchi, et n'envoie que le symbole", async () => {
    await deposerAlertes([ALERTE]);
    expect((await reveiller(160)).notifs).toEqual([]);
    const { notifs, appels } = await reveiller(149.5);
    expect(notifs).toEqual([expect.objectContaining({ body: "Air Liquide descend sous 150 (cours : 149,5)", tag: "alerte-a-once" })]);
    expect(appels).toEqual(["/api/market?action=quote&symbols=AI.PA"]);
    expect((await reveiller(148)).notifs).toEqual([]);
  });

  it("se réarme quand le cours repasse le seuil, pas quand l'appli redépose la même alerte", async () => {
    await deposerAlertes([ALERTE]);
    await reveiller(149);
    await deposerAlertes([ALERTE]);
    expect((await reveiller(149)).notifs).toEqual([]);
    await reveiller(151);
    expect((await reveiller(149)).notifs).toHaveLength(1);
    // Un nouveau seuil est une nouvelle alerte ; une alerte acquittée se tait.
    await deposerAlertes([{ ...ALERTE, seuil: 149 }]);
    expect((await reveiller(148)).notifs).toHaveLength(1);
    await deposerAlertes([{ ...ALERTE, seuil: 140, acquittee: true }]);
    expect((await reveiller(139)).notifs).toEqual([]);
  });

  it("se réarme aussi quand c'est l'appli qui a vu le cours repasser le seuil", async () => {
    await deposerAlertes([ALERTE]);
    await reveiller(149);
    await deposerAlertes([{ ...ALERTE, acquittee: true }]);
    await deposerAlertes([ALERTE]); // réarmée par l'appli, avant le réveil suivant
    expect((await reveiller(149)).notifs).toHaveLength(1);
  });

  it("ne dit rien si les cours ne répondent pas, ni pour une alerte coupée", async () => {
    await deposerAlertes([ALERTE]);
    expect((await reveiller(null)).notifs).toEqual([]);
    await deposerAlertes([{ ...ALERTE, active: false }]);
    expect((await reveiller(100)).appels).toEqual([]);
  });

  it("dit si ce navigateur sait le faire", async () => {
    expect(await programmerVerification(true)).toBe("indisponible");
    const periodicSync = { register: vi.fn(), unregister: vi.fn() };
    const navigateur = (state) => vi.stubGlobal("navigator", {
      serviceWorker: { getRegistration: async () => ({ periodicSync }) }, permissions: { query: async () => ({ state }) },
    });
    navigateur("denied");
    expect(await programmerVerification(true)).toBe("installer");
    expect(periodicSync.register).not.toHaveBeenCalled();
    navigateur("granted");
    expect(await programmerVerification(true)).toBe("actif");
    expect(periodicSync.register).toHaveBeenCalledWith("alertes-cours", { minInterval: 43_200_000 });
  });
});
