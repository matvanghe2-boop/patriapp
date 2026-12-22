import { createElement, useRef, useState } from "react";
import { HelpCircle } from "lucide-react";
import { rareteDe } from "../../lib/badges";
import { iconeDe } from "./iconesBadges";
import Volume from "../volume/Volume";
import "./Medaille.css";

/** Matière CSS de chaque rareté (voir Medaille.css). */
export const MATIERES = { commun: "bronze", "peu-commun": "argent", rare: "or", epique: "platine", legendaire: "diamant" };
const TAILLES_ICONE = { sm: 18, md: 28, lg: 46, xl: 62 };
/** Couches de la tranche : assez pour qu'elle se voie de profil, pas plus. */
const COUCHES = [0, 1, 2, 3, 4, 5];

/**
 * Une médaille en 3D : deux faces et une tranche faite de disques empilés,
 * qui pivotent ensemble. Tout est en `transform` : le compositeur s'en charge
 * sans recalculer la page.
 *
 * `anime` :
 *  · « tour »       — un tour complet en boucle (la célébration) ;
 *  · « balancement » — un lent va-et-vient, la médaille posée dans sa vitrine ;
 *  · rien           — immobile, avec un léger angle.
 * Un tour complet se joue aussi au survol. Mouvement réduit : tout s'arrête.
 *
 * Fermée, la médaille est grise ; un badge secret fermé ne montre qu'un « ? ».
 *
 * `volume` : la vraie médaille frappée dans le métal vient se poser dessus dès
 * qu'elle est prête, avec `date` gravée au dos. Celle-ci reste en dessous :
 * elle donne le dessin de l'icône, et revient si la 3D fait défaut.
 */
export default function Medaille({
  badge, niveau = 1, ouverte = true, secrete = false, taille = "md", anime = null, className = "", volume = false, date = null,
}) {
  const racine = useRef(null);
  const [frappee, setFrappee] = useState(false);
  const rarete = rareteDe(badge, niveau);
  const cachee = secrete && !ouverte;
  // Icône choisie par son nom : créée par `createElement`, pas déclarée ici.
  const icone = cachee ? HelpCircle : iconeDe(badge?.icone);
  const tailleIcone = TAILLES_ICONE[taille] || TAILLES_ICONE.md;
  return (
    <span
      ref={racine}
      className={`medaille ${className}`}
      data-frappee={frappee || undefined}
      data-matiere={ouverte ? MATIERES[rarete.id] : "fermee"}
      data-taille={taille}
      data-anime={anime || undefined}
      aria-hidden="true"
    >
      <span className="medaille-piece">
        {COUCHES.map((i) => (
          <span key={i} className="medaille-couche" style={{ "--i": i }} />
        ))}
        <span className="medaille-face medaille-avant">
          <span className="medaille-anneau" />
          {createElement(icone, { size: tailleIcone, strokeWidth: 2.2, className: "medaille-icone" })}
          <span className="medaille-reflet" />
        </span>
        <span className="medaille-face medaille-arriere">
          <span className="medaille-anneau" />
          <span className="medaille-chiffre">{ouverte ? rarete.matiere.slice(0, 1) : "?"}</span>
        </span>
      </span>
      {ouverte && rarete.id === "legendaire" && (
        <span className="medaille-eclats">
          <span />
          <span />
          <span />
        </span>
      )}
      <span className="medaille-ombre" />
      {volume && (
        <Volume
          scene="medaille"
          donnees={{
            metal: ouverte ? MATIERES[rarete.id] : "fermee",
            icone: cachee ? "?" : badge?.icone,
            svg: () => racine.current?.querySelector("svg.medaille-icone"),
            date: ouverte ? dateGravee(date) : null,
            vivante: ouverte,
          }}
          surPret={setFrappee}
        />
      )}
    </span>
  );
}

/** « 2026-12-05 » → ["5 décembre", "2026"], les deux lignes gravées au dos. */
function dateGravee(iso) {
  if (!iso) return null;
  const d = new Date(`${iso}T00:00:00`);
  return [d.toLocaleDateString("fr-FR", { day: "numeric", month: "long" }), String(d.getFullYear())];
}

/** La médaille d'un badge qui vient de tomber : en grand, avec son ruban, et la date à lire au dos. */
export function GrandeMedaille({ badge, niveau, date }) {
  const modele = useRef(null);
  const [dos, setDos] = useState(false);
  return (
    <Volume
      scene="grandeMedaille"
      donnees={{
        metal: MATIERES[rareteDe(badge, niveau).id],
        icone: badge.icone,
        svg: () => modele.current?.querySelector("svg"),
        date: dateGravee(date),
        dos,
      }}
      secours={
        <div className="py-4">
          <Medaille badge={badge} niveau={niveau} taille="xl" anime="tour" />
        </div>
      }
    >
      <span ref={modele} className="sr-only" aria-hidden="true">{createElement(iconeDe(badge.icone), { size: 24 })}</span>
      <button
        type="button"
        onClick={() => setDos((d) => !d)}
        className="btn-flash rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:text-slate-100"
      >
        {dos ? "Voir la face" : "Voir le dos"}
      </button>
    </Volume>
  );
}
