import { garder } from "./chargeurs";
import { lireHash } from "./useHashRoute";
import { prechargerVolumes } from "../components/volume/catalogue";
import { volumePossible } from "../components/volume/support";

/**
 * Où trouver le code de chaque onglet.
 *
 * Chaque onglet est chargé à la demande, et préchargé dans les temps morts
 * (voir `prechargerOnglets`, App.jsx). La table vit hors d'App pour que
 * `main.jsx` lance le téléchargement du premier écran TOUT DE SUITE, pendant
 * que la session se vérifie, au lieu d'attendre qu'App le demande.
 */
export const CHARGEURS = {
  dashboard: garder(() => import("../components/Dashboard")),
  compte: garder(() => import("../components/CompteCourant")),
  livrets: garder(() => import("../components/Livrets")),
  bourse: garder(() => import("../components/Bourse")),
  simulation: garder(() => import("../components/Simulation")),
  strategie: garder(() => import("../components/StrategieLogs")),
  abonnements: garder(() => import("../components/Abonnements")),
  badges: garder(() => import("../components/Badges")),
};

/** Les fenêtres ouvertes depuis le menu : leur code part après celui des onglets. */
export const CHARGEURS_FENETRES = {
  apparence: garder(() => import("../components/ReglagesApparence")),
  chiffrement: garder(() => import("../components/ReglagesChiffrement")),
  question: garder(() => import("../components/QuestionDonnees")),
  journal: garder(() => import("../components/JournalErreurs")),
  sante: garder(() => import("../components/SanteDonnees")),
  sauvegarde: garder(() => import("../components/SauvegardeAuto")),
  retrospective: garder(() => import("../components/Retrospective")),
  presentation: garder(() => import("../components/ModePresentation")),
  notion: garder(() => import("./notionDuJour")),
  partage: garder(() => import("../components/PartageImage")),
};

/** Les objets 3D, en tout dernier, et seulement si cet appareil sait les dessiner. */
export async function prechargerObjets3D() {
  if (volumePossible()) await prechargerVolumes();
}

/** Télécharge l'onglet désigné par l'adresse. Un échec n'est pas traité ici : React.lazy le retrouvera. */
export function prechargerOngletCourant() {
  const { onglet } = lireHash();
  // `hasOwn` : « constructor » existe sur tout objet, et ce n'est pas un chargeur.
  return CHARGEURS[Object.hasOwn(CHARGEURS, onglet) ? onglet : "dashboard"]().catch(() => {});
}
