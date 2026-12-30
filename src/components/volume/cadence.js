/**
 * Quand la 3D directe a-t-elle le droit de dessiner ?
 *
 * Trente images par seconde suffisent à un objet qui se balance, et laissent la
 * moitié du temps au reste de la page. Sous le doigt, il suit l'écran. Sans
 * geste ni nouvelle donnée, il se rendort après `VEILLE` secondes : un objet
 * qu'on ne regarde plus ne chauffe pas le téléphone.
 */
export const VEILLE = 6;
/** Les planètes parcourent le mois une fois, assez vite pour se reposer aussi tôt que les autres objets. */
export const MOIS = { pause: 1.5, joursParSeconde: 5 };
/** Un peu moins de 1/30 s : l'écran bat à 60 Hz, une image sur deux tombe à 33,3 ms. */
const ECART_MIN = 30;

export const imageDue = (ecoule, prise) => prise || ecoule >= ECART_MIN;

/** L'objet a-t-il encore une raison de bouger ? */
export const eveille = (v) =>
  v.eveil > 0 || v.actif > 0 || v.prise || v.but != null || Math.abs(v.vitesse) > 0.0008;
