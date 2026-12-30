import { useEffect, useRef } from "react";

/**
 * Un ressort amorti qui mène un nombre jusqu'à `but`, puis S'ARRÊTE : aucune
 * image n'est demandée au repos. `dessiner(valeur)` écrit directement dans le
 * document, sans repasser par React à chaque image.
 *
 * `depart` : d'où l'objet part à sa première apparition. Rend une fonction qui
 * lui donne une chiquenaude.
 */
export function useRessort(but, dessiner, { actif = true, calme = false, depart = but, raideur = 60, amorti = 9 } = {}) {
  const etat = useRef({ x: depart, v: 0, image: 0 });
  const dernier = useRef({ but, dessiner, calme, raideur, amorti });
  useEffect(() => {
    dernier.current = { but, dessiner, calme, raideur, amorti };
  });

  const lancer = useRef(() => {
    const e = etat.current;
    if (e.image) return;
    let avant = performance.now();
    const pas = (t) => {
      const d = dernier.current;
      let reste = Math.min(0.05, (t - avant) / 1000);
      avant = t;
      while (reste > 0) {
        const h = Math.min(reste, 1 / 120);
        e.v += ((d.but - e.x) * d.raideur - e.v * d.amorti) * h;
        e.x += e.v * h;
        reste -= h;
      }
      const pose = Math.abs(d.but - e.x) < 0.0008 && Math.abs(e.v) < 0.004;
      if (pose) Object.assign(e, { x: d.but, v: 0 });
      d.dessiner(e.x);
      e.image = pose ? 0 : requestAnimationFrame(pas);
    };
    e.image = requestAnimationFrame(pas);
  });

  useEffect(() => {
    const e = etat.current;
    if (calme || !actif) {
      cancelAnimationFrame(e.image);
      Object.assign(e, { x: calme ? but : e.x, v: 0, image: 0 });
      dernier.current.dessiner(e.x);
    } else lancer.current();
  }, [but, calme, actif]);
  useEffect(() => () => cancelAnimationFrame(etat.current.image), []);

  return (elan) => {
    if (dernier.current.calme) return;
    etat.current.v += elan;
    lancer.current();
  };
}

/**
 * Une avance régulière de 0 à 1 et retour, en `duree` secondes : pour jouer une
 * suite d'images. Même règle : rien ne tourne une fois arrivé.
 */
export function useAvance(ouvert, duree, dessiner, { actif = true, calme = false } = {}) {
  const u = useRef(0);
  const dernier = useRef(dessiner);
  useEffect(() => {
    dernier.current = dessiner;
  });
  useEffect(() => {
    const but = ouvert ? 1 : 0;
    if (calme) u.current = but;
    dernier.current(u.current);
    if (calme || !actif || u.current === but) return undefined;
    let image = 0;
    let avant = performance.now();
    const pas = (t) => {
      const d = (Math.min(0.05, (t - avant) / 1000) / duree) * (ouvert ? 1 : -1);
      avant = t;
      u.current = Math.min(1, Math.max(0, u.current + d));
      dernier.current(u.current);
      if (u.current !== but) image = requestAnimationFrame(pas);
    };
    image = requestAnimationFrame(pas);
    return () => cancelAnimationFrame(image);
  }, [ouvert, duree, actif, calme]);
}
