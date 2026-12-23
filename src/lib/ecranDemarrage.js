/**
 * Fermeture de l'écran de démarrage (`<orbit-splash manual>`, index.html).
 *
 * Il restait trois secondes à chaque nouvel onglet, application prête ou non.
 * Il s'efface maintenant dès que le premier écran est affiché. Le composant
 * garde son propre filet : sans nouvelles de l'application, il se ferme seul
 * au bout de huit secondes.
 */

/** Le temps que la mascotte finisse d'apparaître : la couper en route ferait un clignotement. */
const DUREE_MIN_MS = 800;

let demande = false;

export function fermerEcranDemarrage() {
  if (demande || typeof document === "undefined") return;
  const ecran = document.querySelector("orbit-splash");
  if (typeof ecran?.finish !== "function") return;
  demande = true;
  // À l'image suivante : la première page est alors peinte derrière.
  requestAnimationFrame(() => setTimeout(() => ecran.finish(), Math.max(0, DUREE_MIN_MS - performance.now())));
}
