import { useRef, useState } from "react";
import { Undo2 } from "lucide-react";
import { eur, formatDateShort } from "../lib/finance";
import { memePortefeuille, retablirReleves } from "../lib/rattrapage";
import { garderCopie } from "../lib/sauvegardeAuto";
import { exportAllData, estBacASable } from "../lib/storage";
import { STORAGE_KEYS } from "../lib/PatrimoineContext";
import { useToast } from "../lib/ToastContext";

/**
 * Revenir sur un recalcul de l'historique, depuis le fichier d'une sauvegarde.
 *
 * Restaurer la sauvegarde entière ferait perdre tout ce qui a été saisi depuis.
 * Ici, seule la courbe de performance est comparée, et seuls les relevés qui
 * diffèrent sont repris. Absent tant qu'aucun relevé n'a été recalculé.
 */
export default function RetablirHistorique({ bourseHistory, setBourseHistory }) {
  const fichier = useRef(null);
  const [apercu, setApercu] = useState(null);
  const [erreur, setErreur] = useState("");
  const { showToast } = useToast();

  if (!apercu && !bourseHistory.some((p) => p.recalcule)) return null;

  const lire = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setErreur("");
    setApercu(null);
    let sauvegarde;
    try {
      sauvegarde = JSON.parse(await f.text())?.bourseHistory;
    } catch {
      sauvegarde = null;
    }
    if (!Array.isArray(sauvegarde) || sauvegarde.length === 0) {
      setErreur("Ce fichier n'est pas une sauvegarde Patrium, ou elle ne contient pas d'historique de performance.");
      return;
    }
    if (!memePortefeuille(bourseHistory, sauvegarde)) {
      setErreur(`« ${f.name} » ne correspond pas à ton portefeuille : ses valeurs sont trop différentes des tiennes. Choisis une autre sauvegarde.`);
      return;
    }
    const r = retablirReleves(bourseHistory, sauvegarde);
    if (r.retablis.length === 0) setErreur("Rien à rétablir : tes relevés sont déjà ceux de cette sauvegarde.");
    else setApercu({ ...r, sauvegarde, nom: f.name });
  };

  const valider = async () => {
    const avant = bourseHistory;
    if (!estBacASable()) await garderCopie("avant de rétablir l'historique", exportAllData(STORAGE_KEYS));
    setBourseHistory((h) => retablirReleves(h, apercu.sauvegarde).historique);
    showToast({
      message: `${apercu.retablis.length} relevé(s) rétabli(s) depuis ta sauvegarde.`,
      onUndo: () => setBourseHistory(avant),
    });
    setApercu(null);
  };

  return (
    <div className="mt-3 border-t border-slate-800 pt-3">
      <input
        ref={fichier}
        type="file"
        accept="application/json,.json"
        aria-label="Sauvegarde Patrium"
        onChange={lire}
        className="hidden"
      />
      {!apercu ? (
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <p className="text-micro text-slate-400 max-w-md">
            Un recalcul a faussé ta courbe ? Choisis une sauvegarde faite avant : les relevés qui en diffèrent
            reprennent leur valeur d&apos;origine. Tes ordres et tes positions ne changent pas.
          </p>
          <button
            type="button"
            onClick={() => fichier.current?.click()}
            className="btn-flash shrink-0 flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 px-3 py-1.5 text-xs font-medium"
          >
            <Undo2 size={13} aria-hidden="true" /> Rétablir depuis une sauvegarde
          </button>
        </div>
      ) : (
        <>
          <p className="text-micro text-slate-300">
            <span className="font-medium text-emerald-300">{apercu.retablis.length} relevé(s)</span> reprendraient la valeur
            qu&apos;ils ont dans « {apercu.nom} ». Rien n&apos;est encore enregistré.
            {apercu.sansOrigine.length > 0 &&
              ` ${apercu.sansOrigine.length} relevé(s) recalculé(s) manquent dans cette sauvegarde (à partir du ${formatDateShort(
                apercu.sansOrigine[0]
              )}) : ils gardent leur valeur actuelle.`}
          </p>
          <ul className="mt-2 max-h-44 overflow-y-auto flex flex-col gap-1 pr-1">
            {apercu.retablis.map((r) => (
              <li key={r.date} className="flex items-center justify-between gap-3 text-micro font-data tabular-nums border-b border-slate-800/60 pb-1 last:border-0">
                <span className="text-slate-400">{formatDateShort(r.date)}</span>
                <span className="flex items-center gap-2 ghost-blur">
                  <span className="text-slate-500 line-through">{eur(r.avant)}</span>
                  <span className="text-slate-200">{eur(r.apres)}</span>
                </span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2 mt-3">
            <button
              type="button"
              onClick={valider}
              className="btn-flash rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 px-3 py-1.5 text-xs font-medium"
            >
              Rétablir ces relevés
            </button>
            <button
              type="button"
              onClick={() => setApercu(null)}
              className="text-xs text-slate-400 hover:text-slate-200 border border-slate-700 rounded-lg px-3 py-1.5"
            >
              Annuler
            </button>
          </div>
        </>
      )}
      {erreur && <p role="status" className="mt-2 text-micro text-amber-300">{erreur}</p>}
    </div>
  );
}
