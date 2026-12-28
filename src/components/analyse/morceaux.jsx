import { SOURCES, critereParCle, familleParCle } from "../../../shared/analyse/catalogue.js";
import { formaterMesure, nombreFr } from "../../../shared/analyse/format.js";
import { lireNote } from "../../../shared/analyse/notation.js";
import { dateFr } from "../../lib/formats";
import { NON_CLASSE, SECTEUR_YAHOO } from "../../lib/sectors";

/** Petites pièces communes à la vue des lignes et au dossier. */

/** En-têtes de colonnes : sept familles doivent tenir sur un téléphone. */
export const COURTS = { qualite: "Qual.", solidite: "Solid.", croissance: "Crois.", prix: "Prix", dividende: "Divid.", tendance: "Tend.", risque: "Stab." };

/** Le secteur est aussi le groupe de comparaison : il se lit en français, à la place de l'industrie anglaise de Yahoo. */
export const secteurFr = (secteur) => SECTEUR_YAHOO[secteur] ?? NON_CLASSE;

/** Un « ? » ne passe pas seul à la ligne. */
export const insecable = (texte) => texte.replace(/ ([?!:;])/g, "\u00a0$1");
const SOURCE_COURTE = { comptes: "comptes annuels", analystes: "prévisions d'analystes", cours: "cours de bourse" };

const COULEUR = { favorable: "var(--etat-ok)", defavorable: "var(--etat-attention)", neutre: "var(--etat-neutre)" };
export const couleurTon = (ton, alpha = 1) => `rgb(${COULEUR[ton]} / ${alpha})`;

export const dateLongue = (iso) => (iso ? dateFr(new Date(iso), { day: "numeric", month: "long", year: "numeric" }) : "date inconnue");
export const dateCourte = (iso) => (iso ? dateFr(new Date(iso), { day: "numeric", month: "short" }) : "—");

/**
 * Une note dans sa case. Le nombre porte l'information, la teinte aide à
 * balayer du regard : plus la note s'éloigne de 50, plus elle se voit.
 */
export function CaseNote({ famille, note, etat }) {
  const lecture = lireNote(note);
  const nom = familleParCle(famille).libelle;
  const absente = etat === "sansObjet" ? "sans objet" : "pas assez de données";
  return (
    <span
      className="flex h-8 items-center justify-center rounded-md font-data text-xs tabular-nums text-slate-100"
      style={{ background: note == null ? "transparent" : couleurTon(lecture.ton, 0.1 + (Math.abs(note - 50) / 50) * 0.35) }}
      title={`${nom} : ${note == null ? absente : `${nombreFr(note)} sur 100, ${lecture.libelle}`}`}
    >
      <span className="sr-only">{nom} : </span>
      {note == null ? <span className="text-slate-600">{etat === "sansObjet" ? "s.o." : "—"}</span> : nombreFr(note)}
    </span>
  );
}

/** Position d'une valeur parmi ses comparables : un repère sur une règle, la médiane au milieu. */
export function Regle({ rang, ton }) {
  return (
    <span className="relative block h-1.5 w-full rounded-full bg-slate-800" aria-hidden="true">
      <span className="absolute inset-y-[-2px] left-1/2 w-px bg-slate-600" />
      <span className="absolute top-1/2 h-3 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: `${Math.min(98, Math.max(2, rang))}%`, background: couleurTon(ton) }} />
    </span>
  );
}

/** Une ligne de critère : ce que c'est, la valeur, la médiane, la place. */
export function LigneCritere({ critere }) {
  const c = critereParCle(critere.cle);
  const manque = critere.etat !== "evalue";
  return (
    <li className="py-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-xs text-slate-300">{c.libelle}</span>
        <span className={`shrink-0 font-data text-xs tabular-nums ${manque ? "text-slate-500" : "text-slate-100"}`}>
          {critere.etat === "sansObjet" ? "sans objet" : manque ? "non évaluable" : formaterMesure(c, critere.valeur)}
        </span>
      </div>
      {!manque && (
        <div className="mt-1.5 flex items-center gap-3">
          <Regle rang={critere.rang} ton={lireNote(critere.rang).ton} />
          <span className="shrink-0 whitespace-nowrap text-right font-data text-micro tabular-nums text-slate-500">médiane {formaterMesure(c, critere.mediane)}</span>
        </div>
      )}
      <p className="mt-1 text-micro text-slate-500" title={`${c.calcul} ${SOURCES[c.source]}.`}>{insecable(c.aide)} Source : {SOURCE_COURTE[c.source]}.</p>
    </li>
  );
}
