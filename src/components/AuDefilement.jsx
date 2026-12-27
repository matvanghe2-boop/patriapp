import { startTransition, useCallback, useEffect, useRef, useState } from "react";

/** Distance sous l'écran à laquelle la suite se prépare : assez pour ne pas la voir arriver. */
const AVANCE = "1500px";

/**
 * Une longue liste, un lot à la fois : le premier tout de suite, le suivant
 * quand sa fin approche de l'écran.
 *
 * `useParTranches` finit toujours par tout rendre. Ici, une année d'opérations
 * fait dix mille éléments : les dessiner figeait l'écran, et chaque geste fait
 * ensuite sur la page les payait encore.
 *
 * Là où le navigateur ne sait pas ce qui est visible, tout est rendu.
 *
 * @param {number} total  Nombre de lignes en tout.
 * @param {number} lot    Combien au départ, et de plus à chaque fois.
 * @param {string} [cle]  Ce que la liste montre (période, filtre). Quand elle change, on repart
 *   du premier lot. Pas quand les données changent : la page se replierait sous le doigt.
 * @returns {[number, object]} Combien de lignes rendre, et de quoi poser <LaSuite> dessous.
 */
export function useAuDefilement(total, lot, cle = "") {
  const [etat, setEtat] = useState({ cle, n: lot });
  if (etat.cle !== cle) setEtat({ cle, n: lot });
  const montres = typeof IntersectionObserver === "undefined" ? total : Math.min(total, etat.n);
  const plus = useCallback(() => startTransition(() => setEtat((e) => ({ ...e, n: e.n + lot }))), [lot]);
  return [montres, { reste: total - montres, montres, plus }];
}

/**
 * La fin provisoire de la liste. Un vrai bouton : au clavier et au lecteur
 * d'écran, rien ne défile tout seul.
 *
 * @param {(reste: number) => string} libelle  Ce qu'il reste à voir.
 */
export function LaSuite({ suite: { reste, montres, plus }, libelle, className = "" }) {
  const bouton = useRef(null);
  useEffect(() => {
    if (!bouton.current || reste <= 0) return undefined;
    // Un guetteur par lot : si la fin est encore proche après l'ajout, le
    // nouveau le dit aussitôt, l'ancien n'aurait rien vu changer.
    const guetteur = new IntersectionObserver((vues) => vues.some((v) => v.isIntersecting) && plus(), { rootMargin: AVANCE });
    guetteur.observe(bouton.current);
    return () => guetteur.disconnect();
  }, [reste, montres, plus]);
  if (reste <= 0) return null;
  return (
    <button ref={bouton} type="button" onClick={plus} className={`btn-flash text-mini text-slate-500 hover:text-slate-200 ${className}`}>
      {libelle(reste)}
    </button>
  );
}
