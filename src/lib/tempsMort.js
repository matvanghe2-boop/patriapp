import { REPOS_MS, defilementEnCours } from "./decorCalme";

/**
 * Une file de travaux qui peuvent attendre un temps mort du navigateur.
 *
 * Un seul travail par temps mort, chacun son tour : l'image suivante, un clic
 * ou l'animation en cours passent toujours avant. Rien ne part non plus tant
 * que l'écran de démarrage est là : il s'ouvre sans à-coup, sur un écran prêt.
 * Ni pendant un défilement, où il n'y a pas de temps mort.
 */
const file = [];
let rendezVous = false;

/** Au-delà, le travail passe même si le navigateur est occupé. */
const ATTENTE_MAX_MS = 500;

let demarre = false;
/** L'écran de démarrage est-il encore là ? Si oui, `suite` est appelée à son départ. */
function attendreDemarrage(suite) {
  // Sans `finish`, le composant n'a pas été chargé : il ne partira jamais.
  if (demarre || typeof document.querySelector("orbit-splash")?.finish !== "function") return false;
  window.addEventListener("orbit-splash-done", () => {
    demarre = true;
    suite();
  }, { once: true });
  return true;
}

function suivant() {
  if (rendezVous || file.length === 0) return;
  rendezVous = true;
  const reprendre = () => {
    rendezVous = false;
    suivant();
  };
  if (attendreDemarrage(reprendre)) return;
  const faire = () => {
    if (defilementEnCours()) return void setTimeout(reprendre, REPOS_MS);
    rendezVous = false;
    const travail = file.shift();
    // D'abord le rendez-vous suivant : un travail qui échoue n'arrête pas la file.
    suivant();
    travail?.();
  };
  // Safari n'a pas `requestIdleCallback`.
  if (window.requestIdleCallback) window.requestIdleCallback(faire, { timeout: ATTENTE_MAX_MS });
  else setTimeout(faire, 50);
}

/**
 * @param {() => void} travail
 * @param {{ dAbord?: boolean }} [options] `dAbord` : devant ce qui attend déjà. Pour
 *   ce que l'utilisateur voit, qui passe avant ce qu'on prépare pour plus tard.
 * @returns {() => void} Retire le travail de la file s'il n'a pas encore été fait.
 */
export function quandLibre(travail, { dAbord = false } = {}) {
  if (dAbord) file.unshift(travail);
  else file.push(travail);
  suivant();
  return () => {
    const i = file.indexOf(travail);
    if (i >= 0) file.splice(i, 1);
  };
}
