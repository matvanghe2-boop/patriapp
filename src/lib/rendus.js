import { chargeBalance, etatProjection, pasLingots } from "./volume";

/**
 * Où poser les calques des objets rendus dans Blender (components/volume/Rendu.jsx).
 *
 * Les images sont fixes ; ce qui dépend des chiffres (nombre de lingots,
 * hauteur du sable, étape du chantier) est calculé ici, en fonctions pures.
 */

const borner = (x, min = 0, max = 1) => Math.min(max, Math.max(min, x));

/**
 * Écart à l'écran, en part de l'image, d'un déplacement [x, y, z] de l'objet.
 * `unite` vient de la caméra de Blender, sans perspective : l'écart est exact partout.
 */
export function ecart([x, y, z], [xx, xz, yx, yy, yz]) {
  return [x * xx + z * xz, -(x * yx + y * yy + z * yz)];
}

// ─── Coffre ──────────────────────────────────────────────────────────────────

const PLACES_COFFRE = [];
for (let y = 0; y < 4; y++) {
  for (let z = 0; z < 3; z++) {
    for (let x = 0; x < 4 - y; x++) PLACES_COFFRE.push([(x - (3 - y) / 2) * 0.77, -1.01 + y * 0.255, -z * 0.72]);
  }
}

/** Les lingots du coffre, du plus loin au plus proche : les bas d'abord se remplissent. */
export function lingotsDuCoffre(total) {
  const { nombre } = pasLingots(total, PLACES_COFFRE.length);
  return PLACES_COFFRE.slice(0, nombre).sort((a, b) => a[2] - b[2] || a[1] - b[1]);
}

// ─── Balance ─────────────────────────────────────────────────────────────────

const LINGOTS_PLATEAU = [
  [-0.22, 0, -0.12],
  [0.22, 0, -0.12],
  [-0.22, 0, 0.12],
  [0.22, 0, 0.12],
  [-0.22, 0.115, 0, 1],
  [0, 0.115, 0, 1],
  [0.22, 0.115, 0, 1],
  [0, 0.23, -0.1],
  [0, 0.23, 0.1],
];
const PILES = [[0, 0], ...Array.from({ length: 6 }, (_, i) => [Math.cos((i * Math.PI) / 3) * 0.36, Math.sin((i * Math.PI) / 3) * 0.36])];

/** Ce qui est posé sur les deux plateaux, déjà dans l'ordre du dessin (fond d'abord). */
export function posesBalance(partBourse) {
  const { lingots, pieces } = chargeBalance(partBourse);
  const dessin = (a, b) => a.z - b.z || a.y - b.y;
  return {
    lingots: LINGOTS_PLATEAU.slice(0, lingots)
      .map(([x, y, z, travers]) => ({ x, y, z, travers: !!travers }))
      .sort((a, b) => a.y - b.y || a.z - b.z),
    pieces: Array.from({ length: pieces }, (_, i) => {
      const [x, z] = PILES[i % PILES.length];
      const etage = Math.floor(i / PILES.length);
      // Une pile n'est jamais parfaitement droite.
      return { x: x + (((i * 37) % 11) / 11 - 0.5) * 0.025, y: etage * 0.072 + (x || z ? 0.03 : 0), z };
    }).sort(dessin),
  };
}

// ─── Sablier ─────────────────────────────────────────────────────────────────

const DEMI = 1.5;

/** Rayon du verre à la hauteur `y` du col : le même calcul que dans scripts/blender/rendre.py. */
export function rayonSablier(y) {
  const a = borner(Math.abs(y) / DEMI);
  const evase = 0.8 * Math.sin((Math.min(1, a * 1.12) * Math.PI) / 2) ** 1.55;
  return 0.055 + evase * (a > 0.9 ? 1 - (a - 0.9) * 0.9 : 1);
}

const PAS = 200;
const cumul = [0];
for (let i = 1; i <= PAS; i++) {
  cumul.push(cumul[i - 1] + rayonSablier(-DEMI + ((i - 0.5) / PAS) * DEMI) ** 2);
}

/** Hauteur (de −1,5 au fond à 0 au col) où le sable atteint cette part du VOLUME du bulbe. */
export function niveauSable(part) {
  const vise = borner(part) * cumul[PAS];
  const i = cumul.findIndex((c) => c >= vise);
  if (i <= 0) return -DEMI;
  return -DEMI + ((i - 1 + (vise - cumul[i - 1]) / (cumul[i] - cumul[i - 1])) / PAS) * DEMI;
}

/**
 * Les trois niveaux de sable à l'instant `annee`. En pertes, il reste moins que
 * ce qui a été versé : le sable bleu seul, plus bas.
 */
export function niveauxSablier(serie, annee) {
  const maximum = Math.max(1, ...serie.map((s) => Math.max(s.total, s.versed)));
  const { total, versed } = etatProjection(serie, annee);
  return {
    verse: niveauSable((Math.max(0, Math.min(versed, total)) / maximum) * 0.9),
    gagne: niveauSable((Math.max(0, total) / maximum) * 0.9),
    reserve: -niveauSable(annee / Math.max(1, (serie.length - 1) * 1.03)),
  };
}

// ─── Maison ──────────────────────────────────────────────────────────────────

/** L'étape du chantier : la dernière seulement quand tout est payé. */
export function etapeMaison(part, etapes) {
  return part >= 1 ? etapes : Math.min(etapes - 1, Math.round(borner(part) * etapes));
}

// ─── Texte posé sur une face ─────────────────────────────────────────────────

/**
 * Matrice SVG qui couche un texte écrit dans un rectangle `l` × `h` sur la face
 * dont on connaît trois coins (haut gauche, haut droit, bas gauche), de 0 à 1.
 */
export function coucher([a, b, , d], l, h, [W, H]) {
  const [ax, ay] = [a[0] * W, a[1] * H];
  return [(b[0] * W - ax) / l, (b[1] * H - ay) / l, (d[0] * W - ax) / h, (d[1] * H - ay) / h, ax, ay];
}
