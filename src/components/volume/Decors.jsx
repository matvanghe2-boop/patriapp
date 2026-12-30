import { useState } from "react";
import { Calque, TextePose } from "./Calque";
import { PLACES, adresse } from "./images";
import "./Volume.css";

/**
 * Les petits décors rendus dans Blender : logo, feuillet daté, drapeau, écrans
 * vides. Tous muets pour un lecteur d'écran : le texte d'à côté dit déjà tout.
 */

const scene = (objet) => ({ "--ratio": PLACES[objet].cadre[0] / PLACES[objet].cadre[1] });

export function Logo({ className = "" }) {
  return <img src={adresse("logo")} alt="" width="277" height="420" draggable={false} className={className} />;
}

/** Un feuillet de calendrier à la date `iso`. */
export function Feuillet({ iso, className = "" }) {
  const d = new Date(`${iso}T00:00:00`);
  const texte = { x: 60, textAnchor: "middle", dominantBaseline: "central" };
  return (
    <div className={`decor ${className}`} style={scene("calendrier")} aria-hidden="true">
      <Calque objet="calendrier" nom="corps" />
      <TextePose objet="calendrier" face="mois" h={27}>
        <text {...texte} y={14} fontSize="17" className="decor-mois">
          {d.toLocaleDateString("fr-FR", { month: "short" })}
        </text>
      </TextePose>
      <TextePose objet="calendrier" face="date" h={99}>
        <text {...texte} y={40} fontSize="62" className="decor-jour">
          {d.getDate()}
        </text>
        <text {...texte} y={84} fontSize="20" className="decor-semaine">
          {d.toLocaleDateString("fr-FR", { weekday: "long" })}
        </text>
      </TextePose>
    </div>
  );
}

/** Le drapeau planté au sommet : un objectif atteint. `plante` : il vient de l'être. */
export function Drapeau({ plante = false, className = "" }) {
  return (
    <div className={`decor ${plante ? "decor-plante" : ""} ${className}`} style={scene("drapeau")} aria-hidden="true">
      <Calque objet="drapeau" nom="corps" />
    </div>
  );
}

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
      src={adresse(ILLUSTRATIONS[sujet])}
      alt=""
      draggable={false}
      onError={() => setPanne(true)}
      className="decor-illustration"
    />
  );
}
