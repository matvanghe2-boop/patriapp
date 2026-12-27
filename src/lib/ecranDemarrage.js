/**
 * Fermeture de l'écran de démarrage (`<orbit-splash manual>`, index.html).
 *
 * Il restait trois secondes à chaque nouvel onglet, application prête ou non.
 * Il s'efface maintenant dès que le premier écran est affiché. Le composant
 * garde son propre filet : sans nouvelles de l'application, il se ferme seul
 * au bout de huit secondes.
 */

/**
 * Le temps que la mascotte finisse d'apparaître : la couper en route ferait un
 * clignotement. La version courte (dès la deuxième ouverture du jour) n'a que
 * la mascotte et le nom, posés en 0,4 s.
 */
const DUREE_MIN_MS = { court: 450, complet: 800 };

/**
 * Durée du départ. Les volets du composant commun mettent 0,5 à 0,7 s à
 * s'ouvrir, sur une application déjà prête derrière.
 */
const DEPART_MS = 250;

let demande = false;

export function fermerEcranDemarrage() {
  if (demande || typeof document === "undefined") return;
  const ecran = document.querySelector("orbit-splash");
  if (typeof ecran?.finish !== "function") return;
  demande = true;
  const duree = DUREE_MIN_MS[ecran.mode] ?? DUREE_MIN_MS.complet;
  const partir = () => {
    // Réglé d'ici : `orbit-splash.js` se fabrique dans Orbit, pour toutes les applis.
    ecran.shadowRoot?.querySelectorAll(".panel").forEach((volet) => (volet.style.transitionDuration = `${DEPART_MS}ms`));
    ecran.finish();
  };
  // À l'image suivante : la première page est alors peinte derrière.
  requestAnimationFrame(() => setTimeout(partir, Math.max(0, duree - performance.now())));
}
