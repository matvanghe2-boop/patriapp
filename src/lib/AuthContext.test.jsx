import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act, fireEvent } from "@testing-library/react";
import { createClient } from "@supabase/supabase-js";

/**
 * Ouvrir l'appli avec une session déjà sur l'appareil.
 *
 * Le jeton d'accès vit une heure : passé ce délai, `getSession` attend le
 * réseau pour le renouveler. L'écran restait vide pendant ce temps, et sans
 * réseau il rendait la main à l'écran de connexion, alors que toutes les
 * données sont sur l'appareil.
 */
const URL_ESSAI = "https://essai.supabase.co";
let repondre;
let emettre;
let fermer;

vi.stubEnv("VITE_SUPABASE_URL", URL_ESSAI);
vi.mock("./supabaseClient", () => ({
  isSupabaseConfigured: true,
  supabase: {
    auth: {
      getSession: () => new Promise((r) => (repondre = (session) => r({ data: { session } }))),
      onAuthStateChange: (f) => {
        emettre = f;
        return { data: { subscription: { unsubscribe() {} } } };
      },
      signOut: () => fermer(),
    },
  },
}));

const { AuthProvider, useAuth } = await import("./AuthContext");
const { CLE_SESSION } = await import("./sessionLocale");

const session = (nom, jeton = "ancien") => ({
  access_token: jeton, refresh_token: "r", expires_at: 1, user: { id: "u1", email: nom },
});
const garder = (s) => localStorage.setItem(CLE_SESSION, JSON.stringify(s));

function Ecran() {
  const { user, loading, session: s, signOut } = useAuth();
  return (
    <>
      <p data-testid="ecran">{loading ? "attente" : user ? `appli ${s.access_token}` : "connexion"}</p>
      <button onClick={() => signOut()}>Se déconnecter</button>
    </>
  );
}
const ecran = () => screen.getByTestId("ecran").textContent;
const ouvrir = () => render(<AuthProvider><Ecran /></AuthProvider>);

describe("ouverture avec une session gardée", () => {
  beforeEach(() => {
    localStorage.clear();
    window.history.replaceState(null, "", "/");
  });
  afterEach(() => window.history.replaceState(null, "", "/"));

  it("lit la session là où le SDK la range", () => {
    expect(CLE_SESSION).toBe(createClient(URL_ESSAI, "cle", { auth: { autoRefreshToken: false } }).auth.storageKey);
  });

  it("affiche l'appli tout de suite, sans attendre le renouvellement", async () => {
    garder(session("a"));
    ouvrir();
    expect(ecran()).toBe("appli ancien");
    await act(async () => repondre(session("a", "neuf")));
    expect(ecran()).toBe("appli neuf");
  });

  it("sans réseau, l'appli reste ouverte tant que la session est sur l'appareil", async () => {
    garder(session("a"));
    ouvrir();
    await act(async () => {
      emettre("INITIAL_SESSION", null);
      repondre(null);
    });
    expect(ecran()).toBe("appli ancien");
  });

  it("session refusée pour de bon : le SDK l'efface, et l'écran de connexion revient", async () => {
    garder(session("a"));
    ouvrir();
    localStorage.removeItem(CLE_SESSION);
    await act(async () => emettre("SIGNED_OUT", null));
    expect(ecran()).toBe("connexion");
  });

  it("sans session gardée, attend la réponse avant de montrer la connexion", async () => {
    ouvrir();
    expect(ecran()).toBe("attente");
    await act(async () => repondre(null));
    expect(ecran()).toBe("connexion");
  });

  it.each(["pas du JSON", "{}", '{"user":{"id":"u1"}}'])("ignore une session illisible (%s)", (texte) => {
    localStorage.setItem(CLE_SESSION, texte);
    ouvrir();
    expect(ecran()).toBe("attente");
  });

  it("un lien reçu par e-mail peut changer de compte : on attend sa réponse", () => {
    garder(session("a"));
    window.history.replaceState(null, "", "/#access_token=x&type=recovery");
    ouvrir();
    expect(ecran()).toBe("attente");
  });
});

/**
 * L'appli reste ouverte sans réseau : sur un appareil partagé, « Se
 * déconnecter » doit y refermer la session même si le serveur ne répond pas.
 */
describe("déconnexion", () => {
  const toucher = () => act(async () => fireEvent.click(screen.getByText("Se déconnecter")));

  beforeEach(() => {
    localStorage.clear();
    garder(session("a"));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("hors ligne : l'écran de connexion revient tout de suite, et la session quitte l'appareil", async () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    // Le SDK attend la fin du renouvellement en cours, et n'a encore rien fait.
    fermer = vi.fn(() => new Promise(() => {}));
    ouvrir();
    await toucher();
    expect(ecran()).toBe("connexion");
    expect(localStorage.getItem(CLE_SESSION)).toBeNull();
    // Prévenu ensuite, pour qu'un renouvellement qui aboutirait ne rouvre pas la session.
    expect(fermer).toHaveBeenCalledTimes(1);
  });

  it("serveur qui ne répond pas ou qui échoue : fermée ici quand même", async () => {
    vi.useFakeTimers();
    fermer = () => new Promise(() => {});
    const { unmount } = ouvrir();
    await toucher();
    expect(ecran()).toBe("appli ancien");
    await act(async () => vi.advanceTimersByTimeAsync(4000));
    expect(ecran()).toBe("connexion");
    unmount();

    garder(session("a"));
    fermer = () => Promise.resolve({ error: new Error("Failed to fetch") });
    ouvrir();
    await toucher();
    expect(ecran()).toBe("connexion");
    expect(localStorage.getItem(CLE_SESSION)).toBeNull();
  });

  it("en ligne : c'est le SDK qui ferme la session, une seule fois", async () => {
    fermer = vi.fn(async () => {
      localStorage.removeItem(CLE_SESSION);
      emettre("SIGNED_OUT", null);
      return { error: null };
    });
    ouvrir();
    await toucher();
    expect(ecran()).toBe("connexion");
    expect(fermer).toHaveBeenCalledTimes(1);
  });
});
