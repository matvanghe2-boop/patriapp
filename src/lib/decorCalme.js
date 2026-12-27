/**
 * Le décor se tait pendant qu'on défile, et quand on ne le voit pas.
 *
 * Fond qui dérive, chandeliers, bulles, verre d'eau, médailles, bandeau des
 * indices, particules des flux : tout cela tourne en boucle. Au repos, c'est
 * gratuit ; pendant un défilement, chaque boucle dispute l'image suivante au
 * doigt, et un téléphone en perd les trois quarts. Or l'œil suit alors le
 * contenu : un décor figé une seconde ne se voit pas, une page qui accroche si.
 *
 * Chaque décor suspendu reçoit `data-suspendu`, et la feuille de style met ses
 * animations en pause (effets.css, « Décor suspendu »). L'attribut est posé sur
 * le DÉCOR et non sur `<html>` : là-haut, il ferait recalculer le style de toute
 * la page au début et à la fin de chaque défilement.
 *
 * Un curseur qu'on fait glisser compte comme un défilement : le sablier 3D
 * refaisait ses formes à chaque pas, et le doigt attendait un tiers de seconde.
 *
 * Hors de React, une installation pour toute la visite, comme les révélations.
 */

/** Tout ce qui tourne en boucle dans l'application. */
export const DECORS = [
  ".fond-vivant",
  ".jauge-matelas",
  ".medaille",
  ".bandeau-indice",
  ".compte-a-rebours",
  ".signal-marche",
  ".carte-position[data-holo]",
  ".rubans-flux",
].join(", ");

/** Silence après le dernier mouvement avant de reprendre. */
export const REPOS_MS = 180;

let defile = false;
let calmer = () => {};

/** Un geste lourd commence : le décor et la 3D lui laissent les prochaines images. */
export const calmerLeDecor = () => calmer();

/** Un défilement, ou un curseur, est-il en cours ? Lu par le moteur des objets 3D. */
export const defilementEnCours = () => defile;

export function surveillerDecor() {
  if (typeof window === "undefined" || typeof MutationObserver === "undefined") return () => {};

  /** Chaque décor présent, et s'il est à l'écran. */
  const decors = new Map();
  let minuteur = 0;

  const appliquer = (el) => {
    const suspendre = defile || !decors.get(el);
    if (el.hasAttribute("data-suspendu") === suspendre) return;
    el.toggleAttribute("data-suspendu", suspendre);
    // Les particules des rubans sont animées en SVG : la feuille de style ne
    // peut rien pour elles, l'image a sa propre horloge.
    el.querySelectorAll("svg").forEach((svg) => {
      if (suspendre) svg.pauseAnimations?.();
      else svg.unpauseAnimations?.();
    });
  };

  const observateur =
    typeof IntersectionObserver === "undefined"
      ? null
      : new IntersectionObserver(
          (entrees) => {
            for (const e of entrees) {
              if (!decors.has(e.target)) continue;
              decors.set(e.target, e.isIntersecting);
              appliquer(e.target);
            }
          },
          { rootMargin: "60px" }
        );

  const inscrire = (el) => {
    if (decors.has(el)) return;
    // Vu tant que l'observateur n'a pas dit le contraire. Le fond, lui, est de
    // hauteur nulle et suit l'écran : il est toujours visible.
    decors.set(el, true);
    if (observateur && !el.matches(".fond-vivant")) observateur.observe(el);
    if (defile) appliquer(el);
  };

  const parcourir = (racine) => {
    if (racine.matches(DECORS)) inscrire(racine);
    racine.querySelectorAll(DECORS).forEach(inscrire);
  };

  const mutations = new MutationObserver((liste) => {
    let retraits = false;
    for (const m of liste) {
      m.addedNodes.forEach((n) => n.nodeType === 1 && parcourir(n));
      if (m.removedNodes.length > 0) retraits = true;
    }
    if (!retraits) return;
    for (const el of decors.keys()) {
      if (el.isConnected) continue;
      observateur?.unobserve(el);
      decors.delete(el);
    }
  });
  mutations.observe(document.body, { childList: true, subtree: true });
  parcourir(document.body);

  const changer = (valeur) => {
    if (defile === valeur) return;
    defile = valeur;
    for (const el of decors.keys()) appliquer(el);
  };
  const surDefilement = () => {
    clearTimeout(minuteur);
    minuteur = setTimeout(() => changer(false), REPOS_MS);
    changer(true);
  };
  calmer = surDefilement;
  // Le curseur « Remonter les années » pilote l'objet lui-même : lui le garde en vie.
  const surCurseur = ({ target }) => {
    if (target.type === "range" && !target.closest(".volume-curseur")) surDefilement();
  };
  window.addEventListener("input", surCurseur, { capture: true });
  // `capture` : un tableau qui défile dans sa boîte n'envoie rien à la fenêtre.
  window.addEventListener("scroll", surDefilement, { passive: true, capture: true });

  return () => {
    window.removeEventListener("scroll", surDefilement, { capture: true });
    window.removeEventListener("input", surCurseur, { capture: true });
    clearTimeout(minuteur);
    calmer = () => {};
    changer(false);
    mutations.disconnect();
    observateur?.disconnect();
    decors.clear();
  };
}
