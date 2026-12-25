/**
 * Deux appareils, une archive (PA9) : le dernier qui écrivait effaçait les
 * annonces que l'autre était seul à connaître.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, act } from "@testing-library/react";

const CLE = "filActualite";
const HIER = "2026-08-11T09:00:00.000Z";
const AUJOURDHUI = "2026-08-12T09:00:00.000Z";

let lignesCloud = [];
let ecritures = 0;
const cleDeLigne = (id) => String(id).split(":").slice(1).join(":");

vi.mock("./supabaseClient", () => ({
  isSupabaseConfigured: true,
  supabaseConfig: { url: "https://test.supabase.co", anonKey: "cle-anon" },
  supabase: {
    from: () => ({
      select: () => {
        const lire = () => Promise.resolve({ data: lignesCloud.map((l) => ({ ...l })), error: null });
        return { eq: lire, in: lire };
      },
      update: (champs) => {
        const requete = {};
        const c = {
          eq: (_c, id) => ((requete.cle = cleDeLigne(id)), c),
          or: (f) => ((requete.max = /lte\."([^"]+)"/.exec(f)[1]), c),
          select: () => {
            const ligne = lignesCloud.find((l) => l.key === requete.cle);
            if (!ligne || Date.parse(ligne.updated_at) > Date.parse(requete.max)) return Promise.resolve({ data: [], error: null });
            Object.assign(ligne, champs);
            ecritures += 1;
            return Promise.resolve({ data: [{ id: "x" }], error: null });
          },
        };
        return c;
      },
      insert: (ligne) => {
        if (lignesCloud.some((l) => l.key === ligne.key)) return Promise.resolve({ error: { code: "23505" } });
        lignesCloud.push({ ...ligne });
        ecritures += 1;
        return Promise.resolve({ error: null });
      },
    }),
    auth: {
      getSession: () => Promise.resolve({ data: { session: { user: { id: "u1" }, access_token: "jeton" } } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    },
  },
}));

const { usePersistentState, useManualRefresh, _resetStorageCache } = await import("./storage");

const e = (date) => ({ ticker: "VU.PA", date, type: "Communication", label: date, name: null, fournisseur: null, lien: null });
const fil = (...dates) => ({ "VU.PA": dates.map(e) });
const dates = (memoire) => (memoire?.["VU.PA"] || []).map((x) => x.date);

let ecrire;
let relire;
function Fil() {
  const [memoire, setMemoire] = usePersistentState(CLE, {});
  ecrire = setMemoire;
  relire = useManualRefresh();
  return <div data-testid="fil">{dates(memoire).join(" ")}</div>;
}

const affiche = () => screen.getByTestId("fil").textContent;
const cloud = () => lignesCloud.find((l) => l.key === CLE);
const copieLocale = (valeur, horodatage) => {
  localStorage.setItem(`patrimoine:${CLE}`, JSON.stringify(valeur));
  localStorage.setItem(`patrimoine:__meta:${CLE}`, horodatage);
};
const attendre = (ms) => act(() => new Promise((r) => setTimeout(r, ms)));

describe("archive d'actualités sur deux appareils", () => {
  beforeEach(() => {
    localStorage.clear();
    lignesCloud = [];
    ecritures = 0;
    _resetStorageCache();
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve({ ok: true })));
  });
  afterEach(() => vi.unstubAllGlobals());

  it("à l'ouverture, une version plus récente du cloud ne remplace pas les annonces d'ici : elle s'y ajoute", async () => {
    copieLocale(fil("2026-08-01", "2026-01-15"), HIER);
    lignesCloud = [{ key: CLE, value: fil("2026-08-10"), updated_at: AUJOURDHUI }];
    render(<Fil />);
    await waitFor(() => expect(affiche()).toBe("2026-08-10 2026-08-01 2026-01-15"));
    await waitFor(() => expect(dates(cloud().value)).toEqual(["2026-08-10", "2026-08-01", "2026-01-15"]));
  });

  it("à l'écriture, les annonces que seul le cloud connaît sont gardées", async () => {
    copieLocale(fil("2026-08-01"), AUJOURDHUI);
    lignesCloud = [{ key: CLE, value: fil("2026-08-01"), updated_at: AUJOURDHUI }];
    render(<Fil />);
    await attendre(50);
    // L'autre appareil dépose une annonce, puis celui-ci en apprend une autre.
    Object.assign(cloud(), { value: fil("2026-08-05", "2026-08-01"), updated_at: "2026-08-12T10:00:00.000Z" });
    await act(async () => ecrire(fil("2026-08-09", "2026-08-01")));
    await attendre(1200);
    expect(dates(cloud().value)).toEqual(["2026-08-09", "2026-08-05", "2026-08-01"]);
    expect(affiche()).toBe("2026-08-09 2026-08-05 2026-08-01");
    expect(dates(JSON.parse(localStorage.getItem(`patrimoine:${CLE}`)))).toHaveLength(3);
  });

  it("une fois réunies, les relectures ne renvoient plus rien", async () => {
    copieLocale(fil("2026-08-01"), HIER);
    lignesCloud = [{ key: CLE, value: fil("2026-08-10"), updated_at: AUJOURDHUI }];
    render(<Fil />);
    await waitFor(() => expect(dates(cloud().value)).toHaveLength(2));
    const avant = ecritures;
    await act(async () => { await relire(); });
    await act(async () => { await relire(); });
    await attendre(50);
    expect(ecritures).toBe(avant);
  });

  it("une réunion n'arrête pas l'enregistrement de l'annonce suivante", async () => {
    copieLocale(fil("2026-08-01"), HIER);
    lignesCloud = [{ key: CLE, value: fil("2026-08-10"), updated_at: AUJOURDHUI }];
    render(<Fil />);
    await waitFor(() => expect(affiche()).toBe("2026-08-10 2026-08-01"));
    await act(async () => ecrire((m) => ({ "VU.PA": [e("2026-08-11"), ...m["VU.PA"]] })));
    await attendre(1200);
    expect(dates(cloud().value)).toEqual(["2026-08-11", "2026-08-10", "2026-08-01"]);
  });

  it("à la fermeture, l'archive ne part pas sans avoir été fusionnée", async () => {
    copieLocale(fil("2026-08-01"), HIER);
    lignesCloud = [{ key: CLE, value: fil("2026-08-01"), updated_at: HIER }];
    render(<Fil />);
    await attendre(50);
    await act(async () => ecrire(fil("2026-08-09", "2026-08-01")));
    window.dispatchEvent(new Event("pagehide"));
    expect(fetch.mock.calls.filter(([, o]) => o?.keepalive)).toEqual([]);
    // L'annonce reste sur l'appareil, et repart à l'ouverture suivante.
    expect(dates(JSON.parse(localStorage.getItem(`patrimoine:${CLE}`)))).toHaveLength(2);
  });
});
