import { useState } from "react";

/**
 * L'image des écrans vides. Ce fichier part avec le premier écran (`ui.jsx` le
 * charge) : ni la feuille de style des objets, ni la liste de leurs images.
 */
const ADRESSES = import.meta.glob(
  [
    "./rendus/illustrations-*.webp",
    "./rendus/{tirelire,drapeau,calendrier}-corps.webp",
    "./rendus/maison-etape12.webp",
  ],
  { query: "?url&no-inline", import: "default", eager: true }
);

const ILLUSTRATIONS = {
  epargne: "tirelire-corps",
  bourse: "illustrations-barres",
  notes: "illustrations-carnet",
  abonnements: "illustrations-cartes",
  objectifs: "drapeau-corps",
  liquidites: "illustrations-portefeuille",
  recherche: "illustrations-loupe",
  calendrier: "calendrier-corps",
  graphique: "illustrations-courbe",
  dividendes: "illustrations-pieces",
  operations: "illustrations-recu",
  maison: "maison-etape12",
};

/** L'image d'un écran vide ; `secours`, le pictogramme au trait, si elle ne se charge pas. */
export function Illustration({ sujet, secours }) {
  const [panne, setPanne] = useState(false);
  if (panne || !ILLUSTRATIONS[sujet]) return secours;
  return (
    <img
      loading="lazy"
      decoding="async"
      src={ADRESSES[`./rendus/${ILLUSTRATIONS[sujet]}.webp`]}
      alt=""
      draggable={false}
      onError={() => setPanne(true)}
      className="decor-illustration w-auto max-w-[8rem] h-24 object-contain"
    />
  );
}
