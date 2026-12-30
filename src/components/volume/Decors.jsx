import { Calque, TextePose } from "./Calque";
import { PLACES, adresse } from "./images";
import "./Volume.css";

/**
 * Les petits décors rendus dans Blender : logo, feuillet daté, drapeau (celui des
 * écrans vides est dans Illustration.jsx). Tous muets pour un lecteur d'écran : le texte d'à côté dit déjà tout.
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
