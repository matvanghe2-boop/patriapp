import { useMaintenant } from "../lib/useMaintenant";

/** « à l'instant », « il y a 2 min », « il y a 3 h ». */
export function anciennete(instant, maintenant) {
  const s = Math.max(0, Math.round((maintenant - instant) / 1000));
  if (s < 60) return "à l'instant";
  const m = Math.round(s / 60);
  if (m < 60) return `il y a ${m} min`;
  return `il y a ${Math.round(m / 60)} h`;
}

/**
 * Le seul texte à redessiner quand le temps passe. Son horloge vit ici : placée
 * dans l'écran, elle le refaisait en entier toutes les 30 secondes.
 */
export default function Anciennete({ instant }) {
  return anciennete(instant, useMaintenant(30_000));
}
