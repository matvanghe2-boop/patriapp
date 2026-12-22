import { History, RefreshCw, X as XIcon } from "lucide-react";
import { SectionRepliable } from "../ui";
import RetablirHistorique from "../RetablirHistorique";
import { Depliant } from "./Explication";
import { eur, formatDateShort } from "../../lib/finance";
import { debutRecalculable } from "../../lib/rattrapage";
import { useToast } from "../../lib/ToastContext";

function Recalcul({ bourse, apercu, enCours, onPreparer, onValider, onAnnuler }) {
  if (!apercu) {
    const debut = debutRecalculable(bourse);
    return (
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <p className="text-micro text-slate-400 max-w-md">
          Un creux qui ne correspond à aucune perte réelle ? Le recalcul rejoue ton journal d&apos;opérations contre les
          clôtures réelles et corrige les relevés concernés.
          {debut && ` Ceux d'avant ta correction de cash du ${formatDateShort(debut)} restent tels quels.`}
        </p>
        <button
          type="button"
          onClick={onPreparer}
          disabled={enCours}
          className="btn-flash shrink-0 flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-slate-100 disabled:opacity-40 border border-slate-700 hover:border-slate-500 rounded-lg px-3 py-1.5"
        >
          <RefreshCw size={13} className={enCours ? "animate-spin" : ""} aria-hidden="true" />
          {enCours ? "Calcul..." : "Recalculer l'historique"}
        </button>
      </div>
    );
  }
  if (apercu.length === 0) {
    return (
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <p className="text-micro text-emerald-400">Aucun écart : tes relevés correspondent déjà au journal d&apos;opérations.</p>
        <button type="button" onClick={onAnnuler} className="text-xs text-slate-400 hover:text-slate-200 underline underline-offset-2">
          Fermer
        </button>
      </div>
    );
  }
  return (
    <div>
      <p className="text-micro text-slate-300">
        <span className="font-medium text-amber-300">{apercu.length} relevé(s)</span> seraient corrigés. Rien n&apos;est encore
        enregistré.
      </p>
      <ul className="mt-2 max-h-44 overflow-y-auto flex flex-col gap-1 pr-1">
        {apercu.map((c) => (
          <li
            key={c.date}
            className="flex items-center justify-between gap-3 text-micro font-data tabular-nums border-b border-slate-800/60 pb-1 last:border-0"
          >
            <span className="text-slate-400">{formatDateShort(c.date)}</span>
            <span className="flex items-center gap-2 ghost-blur">
              <span className="text-slate-500 line-through">{eur(c.avant)}</span>
              <span className="text-slate-200">{eur(c.apres)}</span>
              <span className={c.ecart >= 0 ? "text-emerald-400" : "text-rose-400"}>
                {c.ecart >= 0 ? "+" : "−"}
                {eur(Math.abs(c.ecart))}
              </span>
            </span>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2 mt-3">
        <button
          type="button"
          onClick={onValider}
          className="btn-flash rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 px-3 py-1.5 text-xs font-medium"
        >
          Appliquer ces corrections
        </button>
        <button type="button" onClick={onAnnuler} className="text-xs text-slate-400 hover:text-slate-200 border border-slate-700 rounded-lg px-3 py-1.5">
          Annuler
        </button>
      </div>
    </div>
  );
}

/**
 * Corriger la courbe : recalcul, retour à une sauvegarde, suppression d'un point.
 *
 * Un relevé pris en séance peut avoir figé une valeur fausse : c'est le « faux
 * creux » laissé par une vente dont le produit n'était pas crédité en poche
 * cash au même instant. Le rattrapage ne corrige jamais un point existant, seul
 * ce recalcul le peut — et rien n'est écrit avant que l'écart ait été montré,
 * jour par jour.
 *
 * Ces outils ouvraient la page, devant le premier chiffre, alors qu'ils servent
 * une fois par an : ils sont en bas, repliés. Sauf quand une correction attend
 * une réponse, qui ne doit pas se cacher derrière un clic.
 */
export default function OutilsHistorique({ bourse, bourseHistory, setBourseHistory, recalcul }) {
  const { showToast } = useToast();
  if (bourseHistory.length === 0) return null;

  // Suppression annulable, comme partout ailleurs dans l'app, plutôt qu'un
  // `window.confirm` natif : bloquant, et non testable.
  const supprimer = (date) => {
    const avant = bourseHistory;
    setBourseHistory((h) => h.filter((e) => e.date !== date));
    showToast({
      message: `Point du ${formatDateShort(date)} supprimé de l'historique.`,
      onUndo: () => setBourseHistory(avant),
    });
  };

  return (
    <SectionRepliable
      titre="Corriger l'historique"
      icon={History}
      resume={`${bourseHistory.length} relevé${bourseHistory.length > 1 ? "s" : ""}`}
      defautOuvert={Boolean(recalcul.apercu)}
    >
      {bourseHistory.length > 1 && (
        <div>
          <Recalcul bourse={bourse} {...recalcul} />
          <RetablirHistorique bourseHistory={bourseHistory} setBourseHistory={setBourseHistory} />
        </div>
      )}
      <Depliant titre={`Supprimer un relevé (${bourseHistory.length})`} className="!mt-0">
        <div className="max-h-48 overflow-y-auto rounded-lg border border-slate-800 divide-y divide-slate-800">
          {[...bourseHistory].reverse().map((e) => (
            <div key={e.date} className="flex items-center justify-between px-3 py-1.5">
              <span className="font-data">{formatDateShort(e.date)}</span>
              <span className="font-data ghost-blur text-slate-400">{eur(e.valeur)}</span>
              <button
                type="button"
                onClick={() => supprimer(e.date)}
                aria-label={`Supprimer le point du ${formatDateShort(e.date)}`}
                title="Supprimer ce point"
                className="text-slate-500 hover:text-rose-400 p-1"
              >
                <XIcon size={13} aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      </Depliant>
    </SectionRepliable>
  );
}
