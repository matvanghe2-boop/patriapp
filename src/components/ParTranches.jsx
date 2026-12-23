import { Children, startTransition, useEffect, useState } from "react";
import { quandLibre } from "../lib/tempsMort";

/** `wheel` et `touchmove` : le geste compte même quand la page est encore trop courte pour défiler. */
const GESTES = ["scroll", "wheel", "touchmove"];

/**
 * Affiche d'abord le haut d'un écran long, puis la suite par tranches, dans
 * les temps morts qui suivent la première image.
 *
 * Un tableau de bord de dix-sept blocs calculait tout avant de montrer quoi
 * que ce soit, alors que l'écran n'en contient que trois ou quatre. Rien n'est
 * retiré : la suite arrive sous le pli, et d'un seul coup dès que l'utilisateur
 * descend. Sur un appareil occupé, les temps morts sont rares : il tomberait
 * sinon sur un bas de page vide.
 *
 * Tout est rendu d'un coup quand la page est déjà défilée (elle serait trop
 * courte, et le navigateur la ferait remonter) et là où le navigateur ne sait
 * pas ce qui est visible (tests).
 *
 * @param {number} total     Nombre d'éléments à rendre en tout.
 * @param {number} premiere  Combien dès la première image : de quoi remplir l'écran.
 * @param {number} pas       Combien de plus à chaque temps mort.
 * @returns {number} Combien d'éléments rendre maintenant.
 */
export function useParTranches(total, premiere, pas = 1) {
  const [montres, setMontres] = useState(() =>
    typeof IntersectionObserver === "undefined" || window.scrollY > window.innerHeight / 2 ? Infinity : premiere
  );
  const fini = montres >= total;
  useEffect(() => {
    // Une fois tout affiché, un élément ajouté ensuite apparaît immédiatement.
    if (fini) return montres === Infinity ? undefined : quandLibre(() => setMontres(Infinity));
    return quandLibre(() => startTransition(() => setMontres((n) => n + pas)), { dAbord: true });
  }, [montres, fini, pas]);
  useEffect(() => {
    if (fini) return undefined;
    const descendre = (e) => {
      // Le retour en haut d'un changement d'onglet n'est pas une descente.
      if (e.type === "scroll" && window.scrollY <= 0) return;
      startTransition(() => setMontres(Infinity));
    };
    GESTES.forEach((g) => window.addEventListener(g, descendre, { passive: true }));
    return () => GESTES.forEach((g) => window.removeEventListener(g, descendre));
  }, [fini]);
  return montres;
}

/** Les enfants directs, par tranches. Une condition fausse garde sa place : rien ne se remonte. */
export default function ParTranches({ premiere, pas, children }) {
  const enfants = Children.toArray(children);
  const montres = useParTranches(enfants.length, premiere, pas);
  return montres >= enfants.length ? enfants : enfants.slice(0, montres);
}
