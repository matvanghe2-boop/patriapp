/**
 * La session que le SDK Supabase garde sur cet appareil, lue sans l'attendre.
 *
 * `getSession` renouvelle un jeton expiré avant de répondre : au-delà d'une
 * heure sans ouvrir l'appli, l'écran attendait donc le réseau, alors que toutes
 * les données sont déjà là. Cette lecture-ci dit seulement QUI est connecté ;
 * les requêtes, elles, passent toujours par `getSession` et un jeton valide.
 */
const url = import.meta.env.VITE_SUPABASE_URL;

/** Où le SDK range la session : `sb-<projet>-auth-token`, son nom par défaut. */
export const CLE_SESSION = url ? `sb-${new URL(url).hostname.split(".")[0]}-auth-token` : undefined;

/** La session gardée, jeton expiré ou non ; `null` s'il n'y en a pas de lisible. */
export function lireSessionLocale() {
  try {
    const session = JSON.parse(localStorage.getItem(CLE_SESSION));
    return session?.user?.id && session.refresh_token ? session : null;
  } catch {
    return null;
  }
}
