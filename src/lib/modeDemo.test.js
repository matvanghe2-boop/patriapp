import { afterEach, describe, expect, it, vi } from "vitest";

const vraiStockage = Object.getOwnPropertyDescriptor(window, "localStorage");
const VRAIES = JSON.stringify([{ name: "Mon livret" }]);

async function ouvrir(adresse) {
  vi.resetModules();
  window.history.replaceState(null, "", adresse);
  vi.stubEnv("VITE_SUPABASE_URL", "https://exemple.supabase.co");
  vi.stubEnv("VITE_SUPABASE_ANON_KEY", "cle-publique");
  const demo = await import("./modeDemo");
  return { ...demo, ...(await import("./supabaseClient")), ...(await import("./storage")), ...(await import("./sauvegardeAuto")) };
}

afterEach(() => {
  if (vraiStockage) Object.defineProperty(window, "localStorage", vraiStockage);
  else delete window.localStorage;
  localStorage.clear();
  vi.unstubAllEnvs();
  vi.resetModules();
  window.history.replaceState(null, "", "/");
});

describe("la démo publique", () => {
  it("coupe Supabase et ne lit pas les données de l'appareil", async () => {
    localStorage.setItem("patrimoine:livrets", VRAIES);
    const { enDemo, isSupabaseConfigured, supabase, exportAllData } = await ouvrir("/?demo");
    expect(enDemo).toBe(true);
    expect(isSupabaseConfigured).toBe(false);
    expect(supabase).toBeNull();
    expect(exportAllData(["livrets"]).livrets).toBeUndefined();
  });

  it("« Tout réinitialiser » et « Restaurer » ne touchent pas aux vraies données", async () => {
    localStorage.setItem("patrimoine:livrets", VRAIES);
    const { clearAllData, importAllData, exportAllData } = await ouvrir("/?demo");
    importAllData({ livrets: [{ name: "Essai" }] });
    expect(exportAllData(["livrets"]).livrets).toEqual([{ name: "Essai" }]);
    clearAllData(["livrets"]);
    Object.defineProperty(window, "localStorage", vraiStockage ?? { value: localStorage, configurable: true });
    expect(localStorage.getItem("patrimoine:livrets")).toBe(VRAIES);
  });

  it("n'écrit aucune copie de secours et ne télécharge rien", async () => {
    const ouvrirBase = vi.fn();
    vi.stubGlobal("indexedDB", { open: ouvrirBase });
    const { garderCopie, effacerCopies, sauvegardeDeLaSemaine } = await ouvrir("/?demo");
    const donnees = () => ({ livrets: [{ name: "Essai" }] });
    await garderCopie("essai", donnees());
    await effacerCopies();
    expect((await sauvegardeDeLaSemaine(donnees)).issue).toBe("rien");
    expect(ouvrirBase).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("laisse au service worker les vraies alertes de cours", async () => {
    const ouvrirCache = vi.fn();
    const desinscrire = vi.fn();
    vi.stubGlobal("caches", { open: ouvrirCache });
    vi.stubGlobal("navigator", { serviceWorker: { getRegistration: async () => ({ periodicSync: { unregister: desinscrire } }) } });
    await ouvrir("/?demo");
    const { deposerAlertes, programmerVerification } = await import("./alertesFermees");
    await deposerAlertes([]);
    expect(await programmerVerification(false)).toBe("indisponible");
    expect(ouvrirCache).not.toHaveBeenCalled();
    expect(desinscrire).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("n'envoie pas ses rappels inventés en vraies notifications", async () => {
    const envoyee = vi.fn();
    vi.stubGlobal("Notification", Object.assign(function (...args) { envoyee(...args); }, { permission: "granted" }));
    const rappel = { id: "r", label: "Essai", type: "monthly", day: 1, active: true };
    for (const [adresse, fois] of [["/?demo", 0], ["/", 1]]) {
      await ouvrir(adresse);
      const { createElement } = await import("react");
      const { render, cleanup } = await import("@testing-library/react");
      const { default: Notifications } = await import("../components/Notifications");
      render(createElement(Notifications, { reminders: [], setReminders: () => {}, alertes: [rappel] }));
      expect(envoyee).toHaveBeenCalledTimes(fois);
      cleanup();
    }
    vi.unstubAllGlobals();
  });

  it("sans ?demo, rien ne change", async () => {
    localStorage.setItem("patrimoine:livrets", VRAIES);
    const { enDemo, isSupabaseConfigured, exportAllData } = await ouvrir("/");
    expect(enDemo).toBe(false);
    expect(isSupabaseConfigured).toBe(true);
    expect(exportAllData(["livrets"]).livrets).toEqual(JSON.parse(VRAIES));
  });
});
