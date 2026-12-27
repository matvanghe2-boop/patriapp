import { createContext, useContext, useEffect, useState } from "react";
import { supabase, isSupabaseConfigured } from "./supabaseClient";
import { CLE_SESSION, lireSessionLocale } from "./sessionLocale";

const AuthContext = createContext(null);

/** Retour d'un lien reçu par e-mail : le compte qu'il ouvre peut être un autre. */
const retourDeLien = () => /[#?&](access_token|code|error)=/.test(window.location.search + window.location.hash);

/** Au-delà, le serveur est tenu pour injoignable. */
const ATTENTE_DECONNEXION_MS = 4000;

export function AuthProvider({ children }) {
  // Une session déjà sur cet appareil ouvre l'application tout de suite : ses
  // données y sont aussi. Son renouvellement suit en arrière-plan.
  const [session, setSession] = useState(() => (isSupabaseConfigured && !retourDeLien() ? lireSessionLocale() : null));
  const [loading, setLoading] = useState(isSupabaseConfigured && !session);

  useEffect(() => {
    // Rien à faire sans Supabase : `loading` vaut déjà `false`.
    if (!isSupabaseConfigured) return undefined;
    // Le SDK répond aussi « pas de session » quand le réseau manque pour la
    // renouveler. Il ne l'EFFACE que si elle est refusée ou fermée : tant
    // qu'elle est là, l'utilisateur est toujours connecté.
    const suivre = (nouvelle) => setSession(nouvelle ?? lireSessionLocale());
    // Récupère la session persistée (localStorage) au chargement — c'est ce
    // qui évite d'avoir à se reconnecter à chaque ouverture de l'app.
    supabase.auth.getSession().then(({ data }) => {
      suivre(data.session);
      setLoading(false);
    });
    // Écoute les changements (connexion, déconnexion, refresh de token en
    // arrière-plan) pour garder l'app synchronisée avec l'état réel.
    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => suivre(newSession));
    return () => sub.subscription.unsubscribe();
  }, []);

  /**
   * Le SDK garde la session quand il n'a pas pu la renouveler ou joindre le
   * serveur, et ne le dit que par une erreur : sans réseau, le bouton ne
   * faisait rien, et les données restaient à l'écran. Elle est alors retirée
   * de cet appareil.
   */
  const signOut = async () => {
    if (navigator.onLine) {
      const delai = new Promise((r) => setTimeout(() => r({ error: "délai dépassé" }), ATTENTE_DECONNEXION_MS));
      const { error } = await Promise.race([supabase.auth.signOut(), delai]).catch((e) => ({ error: e }));
      if (!error) return;
    }
    localStorage.removeItem(CLE_SESSION);
    setSession(null);
    // Dit au SDK aussi : un renouvellement en cours rouvrirait sinon la session.
    supabase.auth.signOut().catch(() => {});
  };

  const value = {
    session,
    user: session?.user ?? null,
    loading,
    signInWithPassword: (email, password) => supabase.auth.signInWithPassword({ email, password }),
    signUp: (email, password) => supabase.auth.signUp({ email, password }),
    signOut,
    // Le lien de réinitialisation ramène sur l'app avec un jeton de session
    // dans l'URL ; `detectSessionInUrl` (voir supabaseClient.js) l'échange
    // automatiquement contre une session, ce qui connecte l'utilisateur.
    resetPassword: (email) =>
      supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin }),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth doit être utilisé à l'intérieur de <AuthProvider>");
  return ctx;
}
