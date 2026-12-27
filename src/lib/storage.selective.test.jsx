/**
 * Synchroniser seulement ce qui a changé.
 *
 * Toutes les valeurs repartaient à chaque relecture (toutes les 45 s et à
 * chaque retour sur l'appli), et l'ouverture renvoyait en plus chaque valeur
 * identique. La fausse base compte ici ce qui voyage vraiment : elle respecte
 * les colonnes demandées et les filtres, comme PostgREST.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act, fireEvent } from "@testing-library/react";

const HIER = "2026-08-11T09:00:00.000Z";
const AUJOURDHUI = "2026-08-12T09:00:00.000Z";
const DEMAIN = "2026-08-13T09:00:00.000Z";

let lignes = [];
let valeursLues = [];
let ecrites = [];
let enPanne = false;
/** Délais, en ms : renouvellement du jeton, et téléchargement des valeurs. */
let jetonLent = 0;
let valeursLentes = 0;

vi.mock("./supabaseClient", () => {
  const cle = (id) => String(id).split(":").slice(1).join(":");
  const lire = (colonnes, filtre) => {
    const data = lignes.filter(filtre).map((l) => {
      const rendue = { key: l.key, updated_at: l.updated_at };
      if (colonnes.includes("value")) {
        valeursLues.push(l.key);
        rendue.value = l.value;
      }
      return rendue;
    });
    const attente = colonnes.includes("value") ? valeursLentes : 0;
    return new Promise((r) => (attente ? setTimeout(() => r({ data, error: null }), attente) : r({ data, error: null })));
  };
  const reponse = { data: { session: { user: { id: "u1" }, access_token: "jeton" } } };
  return {
    isSupabaseConfigured: true,
    supabaseConfig: { url: "https://test.supabase.co", anonKey: "cle-anon" },
    supabase: {
      from: () => ({
        select: (colonnes) => ({
          eq: () => lire(colonnes, () => true),
          in: (_c, ids) => lire(colonnes, (l) => ids.map(cle).includes(l.key)),
        }),
        update: (champs) => {
          const r = {};
          const c = {
            eq: (_c, id) => ((r.cle = cle(id)), c),
            or: (f) => ((r.max = /lte\."([^"]+)"/.exec(f)[1]), c),
            select: () => {
              if (enPanne) return Promise.resolve({ data: null, error: { message: "Failed to fetch" } });
              const l = lignes.find((x) => x.key === r.cle);
              if (!l || Date.parse(l.updated_at) > Date.parse(r.max)) return Promise.resolve({ data: [], error: null });
              Object.assign(l, champs);
              ecrites.push(r.cle);
              return Promise.resolve({ data: [{ id: "x" }], error: null });
            },
          };
          return c;
        },
        insert: (l) => {
          if (lignes.some((x) => x.key === l.key)) return Promise.resolve({ error: { code: "23505" } });
          lignes.push({ key: l.key, value: l.value, updated_at: l.updated_at });
          ecrites.push(l.key);
          return Promise.resolve({ error: null });
        },
        upsert: () => Promise.resolve({ error: null }),
      }),
      auth: {
        getSession: () => new Promise((r) => (jetonLent ? setTimeout(() => r(reponse), jetonLent) : r(reponse))),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      },
    },
  };
});

const { usePersistentState, useManualRefresh, _resetStorageCache } = await import("./storage");
const { creerConfiguration, chiffrer, exporterCle, estChiffre } = await import("./chiffrement");

const CLES = ["livrets", "bourse", "filActualite"];
let relire;
let ecrireAuto;
function Appli() {
  const [livrets] = usePersistentState("livrets", null);
  const [bourse, , setAuto] = usePersistentState("bourse", null);
  usePersistentState("filActualite", {});
  relire = useManualRefresh();
  ecrireAuto = setAuto;
  return <p data-testid="valeurs">{JSON.stringify([livrets, bourse])}</p>;
}
const affiche = () => JSON.parse(screen.getByTestId("valeurs").textContent);
const attendre = (ms) => act(() => new Promise((r) => setTimeout(r, ms)));
const local = (key, valeur, date) => {
  localStorage.setItem(`patrimoine:${key}`, JSON.stringify(valeur));
  localStorage.setItem(`patrimoine:__meta:${key}`, date);
};
const VALEURS = { livrets: ["Livret A"], bourse: { cours: 100 }, filActualite: { "VU.PA": [] } };

describe("synchronisation sélective", () => {
  beforeEach(() => {
    localStorage.clear();
    // Postgres n'écrit pas la date comme l'appareil : c'est le même instant.
    lignes = CLES.map((key) => ({ key, value: VALEURS[key], updated_at: "2026-08-12T09:00:00+00:00" }));
    CLES.forEach((key) => local(key, VALEURS[key], AUJOURDHUI));
    valeursLues = [];
    ecrites = [];
    enPanne = false;
    jetonLent = 0;
    valeursLentes = 0;
    _resetStorageCache();
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve({ ok: true })));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("rien n'a changé : ni l'ouverture ni la relecture ne font voyager une valeur", async () => {
    render(<Appli />);
    await attendre(60);
    await act(() => relire());
    await attendre(60);
    expect(valeursLues).toEqual([]);
    expect(ecrites).toEqual([]);
  });

  it("une seule valeur plus récente ailleurs : elle seule est téléchargée, et adoptée", async () => {
    Object.assign(lignes[0], { value: ["Livret A", "LDDS"], updated_at: DEMAIN });
    render(<Appli />);
    await attendre(60);
    expect(valeursLues).toEqual(["livrets"]);
    expect(affiche()[0]).toEqual(["Livret A", "LDDS"]);

    valeursLues = [];
    Object.assign(lignes[1], { value: { cours: 200 }, updated_at: DEMAIN });
    await act(() => relire());
    expect(valeursLues).toEqual(["bourse"]);
    expect(affiche()[1]).toEqual({ cours: 200 });
  });

  it("cet appareil est en avance : sa version repart", async () => {
    Object.assign(lignes[1], { value: { cours: 1 }, updated_at: HIER });
    render(<Appli />);
    await attendre(60);
    expect(ecrites).toEqual(["bourse"]);
    expect(lignes[1].value).toEqual({ cours: 100 });
  });

  it("absente du cloud : elle y est créée", async () => {
    lignes = lignes.filter((l) => l.key !== "livrets");
    render(<Appli />);
    await attendre(60);
    expect(ecrites).toEqual(["livrets"]);
  });

  it("une actualisation des cours restée en attente repart à l'ouverture suivante, à date égale", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { unmount } = render(<Appli />);
    await attendre(60);
    enPanne = true;
    await act(async () => ecrireAuto({ cours: 150 }));
    unmount();

    // L'appli est rouverte : la mémoire est vide, le stockage reste.
    enPanne = false;
    _resetStorageCache();
    render(<Appli />);
    await attendre(60);
    expect(ecrites).toEqual(["bourse"]);
    expect(lignes[1].value).toEqual({ cours: 150 });

    // Une fois arrivée, elle ne repart plus.
    ecrites = [];
    _resetStorageCache();
    document.body.innerHTML = "";
    render(<Appli />);
    await attendre(60);
    expect(ecrites).toEqual([]);
  });

  it("appareil dont la date locale a disparu depuis la lecture : la valeur est demandée, jamais perdue", async () => {
    render(<p />);
    function Tardif() {
      const [v] = usePersistentState("bourse", null);
      return <p data-testid="tardif">{JSON.stringify(v)}</p>;
    }
    render(<Appli />);
    await attendre(60);
    localStorage.removeItem("patrimoine:bourse");
    localStorage.removeItem("patrimoine:__meta:bourse");
    render(<Tardif />);
    await attendre(60);
    expect(JSON.parse(screen.getByTestId("tardif").textContent)).toEqual({ cours: 100 });
  });

  it("une clé qu'aucun écran n'affiche n'est téléchargée qu'à l'ouverture de cet écran", async () => {
    lignes.push({ key: "watchlistDailyData", value: { "AI.PA": 95 }, updated_at: DEMAIN });
    lignes.push({ key: "ancienneRubrique", value: "gros fichier", updated_at: DEMAIN });
    render(<Appli />);
    await attendre(60);
    expect(valeursLues).toEqual([]);

    function Tardif() {
      const [v] = usePersistentState("watchlistDailyData", null);
      return <p data-testid="tardif">{JSON.stringify(v)}</p>;
    }
    render(<Tardif />);
    await attendre(60);
    expect(valeursLues).toEqual(["watchlistDailyData"]);
    expect(JSON.parse(screen.getByTestId("tardif").textContent)).toEqual({ "AI.PA": 95 });
    expect(ecrites).toEqual([]);
  });

  /** Un écran de saisie : « ajouter » part de ce qui est affiché, « remplacer » impose sa valeur. */
  function Saisie({ cle, nom = "" }) {
    const [v, set] = usePersistentState(cle, null);
    return (
      <>
        <p data-testid={`vu${nom}`}>{JSON.stringify(v)}</p>
        <button onClick={() => set((l) => [...l, "ma saisie"])}>{`ajouter${nom}`}</button>
        <button onClick={() => set(["remplacé"])}>{`remplacer${nom}`}</button>
      </>
    );
  }
  const vu = (nom = "") => JSON.parse(screen.getByTestId(`vu${nom}`).textContent);
  const enLocal = (cle) => JSON.parse(localStorage.getItem(`patrimoine:${cle}`));
  const enCloud = (cle) => lignes.find((l) => l.key === cle).value;

  it("saisie pendant le renouvellement du jeton : elle s'ajoute à ce que l'autre appareil a changé", async () => {
    Object.assign(lignes[0], { value: ["Livret A", "LDDS"], updated_at: DEMAIN });
    jetonLent = 300;
    render(<Saisie cle="livrets" />);
    await attendre(50);
    fireEvent.click(screen.getByText("ajouter"));
    expect(vu()).toEqual(["Livret A", "ma saisie"]);
    await attendre(1500);
    const attendu = ["Livret A", "LDDS", "ma saisie"];
    expect([vu(), enLocal("livrets"), enCloud("livrets")]).toEqual([attendu, attendu, attendu]);
  });

  it("saisie sur un écran ouvert plus tard, pendant le téléchargement de sa valeur : rien ne se perd", async () => {
    lignes.push({ key: "notes", value: ["ancienne", "autre appareil"], updated_at: DEMAIN });
    local("notes", ["ancienne"], HIER);
    render(<Appli />);
    await attendre(60);
    // Plus long que le délai avant envoi : la copie périmée ne doit pas partir la première.
    valeursLentes = 1200;
    render(<Saisie cle="notes" />);
    await attendre(50);
    fireEvent.click(screen.getByText("ajouter"));
    await attendre(2800);
    const attendu = ["ancienne", "autre appareil", "ma saisie"];
    expect([vu(), enLocal("notes"), enCloud("notes")]).toEqual([attendu, attendu, attendu]);
  });

  it("deux écrans sur la même rubrique : le second n'efface pas la saisie du premier", async () => {
    Object.assign(lignes[0], { value: ["Livret A", "LDDS"], updated_at: DEMAIN });
    jetonLent = 300;
    render(<><Saisie cle="livrets" nom="1" /><Saisie cle="livrets" nom="2" /></>);
    await attendre(50);
    fireEvent.click(screen.getByText("ajouter2"));
    await attendre(1500);
    const attendu = ["Livret A", "LDDS", "ma saisie"];
    expect([vu("1"), vu("2"), enCloud("livrets")]).toEqual([attendu, attendu, attendu]);
  });

  it("saisie suivie du départ de l'écran, avant l'arrivée de la valeur : elle est gardée elle aussi", async () => {
    lignes.push({ key: "notes", value: ["ancienne", "autre appareil"], updated_at: DEMAIN });
    local("notes", ["ancienne"], HIER);
    render(<Appli />);
    await attendre(60);
    valeursLentes = 300;
    const ecran = render(<Saisie cle="notes" />);
    await attendre(50);
    fireEvent.click(screen.getByText("ajouter"));
    ecran.unmount();
    await attendre(1000);
    const attendu = ["ancienne", "autre appareil", "ma saisie"];
    expect([enLocal("notes"), enCloud("notes")]).toEqual([attendu, attendu]);
  });

  it("une saisie qui remplace tout est la dernière en date : elle l'emporte", async () => {
    Object.assign(lignes[0], { value: ["Livret A", "LDDS"], updated_at: DEMAIN });
    jetonLent = 300;
    render(<Saisie cle="livrets" />);
    await attendre(50);
    fireEvent.click(screen.getByText("remplacer"));
    await attendre(1500);
    expect([vu(), enCloud("livrets")]).toEqual([["remplacé"], ["remplacé"]]);
  });

  it("une écriture restée en attente sur une rubrique qu'aucun écran n'affiche repart aussi", async () => {
    lignes.push({ key: "rattachementReglages", value: "ancien", updated_at: HIER });
    local("rattachementReglages", "jamais parti", AUJOURDHUI);
    localStorage.setItem("patrimoine:__aEnvoyer:rattachementReglages", "1");
    // Jamais arrivée dans le cloud : elle y est créée.
    local("calendrierDatesManuelles", ["12 mars"], AUJOURDHUI);
    localStorage.setItem("patrimoine:__aEnvoyer:calendrierDatesManuelles", "1");
    _resetStorageCache();
    render(<Appli />);
    await attendre(100);
    expect(enCloud("rattachementReglages")).toBe("jamais parti");
    expect(enCloud("calendrierDatesManuelles")).toEqual(["12 mars"]);
    expect(localStorage.getItem("patrimoine:__aEnvoyer:rattachementReglages")).toBeNull();
  });

  it("chiffrement actif : une ligne restée en clair est encore réécrite chiffrée à l'ouverture", async () => {
    const { cle, config } = await creerConfiguration("une phrase secrète assez longue");
    localStorage.setItem("patrimoine:__cleChiffrement", await exporterCle(cle));
    lignes[1].value = await chiffrer(cle, VALEURS.bourse);
    lignes.push({ key: "__chiffrement", value: config, updated_at: HIER });
    _resetStorageCache();
    render(<Appli />);
    await attendre(300);
    expect(estChiffre(lignes[0].value)).toBe(true);
    expect(affiche()).toEqual([VALEURS.livrets, VALEURS.bourse]);
  });
});
