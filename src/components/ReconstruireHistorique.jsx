import { useMemo, useState } from "react";
import { History } from "lucide-react";
import { Card, CardLabel, GhostButton, CARD_THEMES } from "./ui";
import { eur, eurSigne } from "../lib/finance";
import { apercuReconstruction, reconstruire } from "../lib/reconstruction";
import { copieAvant } from "../lib/copieAvant";
import { useToast } from "../lib/ToastContext";

/** « 12,00 € → 13,50 € », ou une seule valeur quand rien ne bouge. */
function AvantApres({ avant, apres, format }) {
  if (Math.abs((avant ?? 0) - (apres ?? 0)) < 0.005) return <span className="ghost-blur text-slate-400">{format(apres ?? 0)}</span>;
  return (
    <span className="ghost-blur">
      <span className="text-slate-500">{format(avant ?? 0)}</span> → <span className="text-slate-100">{format(apres ?? 0)}</span>
    </span>
  );
}

/**
 * Remettre en jeu les ordres figés par une ancienne saisie à la main.
 *
 * Ne s'affiche que s'il y a quelque chose à corriger : une ligne dont le PRU
 * ou la plus-value change une fois ses ordres rejoués.
 */
export default function ReconstruireHistorique({ bourse, setBourse }) {
  const { showToast } = useToast();
  const lignes = useMemo(() => apercuReconstruction(bourse), [bourse]);
  const utiles = lignes.filter((l) => l.possible && l.change);
  const impossibles = lignes.filter((l) => !l.possible);
  const [ouvert, setOuvert] = useState(false);
  // Écartées plutôt que choisies : une ligne qui apparaît ensuite est cochée.
  const [ecartees, setEcartees] = useState(() => new Set());

  if (utiles.length === 0) return null;

  const choisies = utiles.filter((l) => !ecartees.has(l.ticker));
  const basculer = (ticker) =>
    setEcartees((prev) => {
      const suivant = new Set(prev);
      if (!suivant.delete(ticker)) suivant.add(ticker);
      return suivant;
    });

  const valider = async () => {
    const precedent = bourse;
    await copieAvant("avant de reconstruire l'historique");
    setBourse(reconstruire(bourse, choisies.map((l) => l.ticker)));
    setOuvert(false);
    showToast({
      message: `Historique reconstruit pour ${choisies.length} action(s). Titres et cash inchangés.`,
      onUndo: () => setBourse(precedent),
    });
  };

  return (
    <Card accent={CARD_THEMES.amber}>
      <CardLabel icon={History}>Anciens ordres à recalculer</CardLabel>
      <p className="text-sm text-slate-300 mt-1">
        {utiles.length} action{utiles.length > 1 ? "s ont" : " a"} des ordres figés par une ancienne saisie à la main : leur prix de
        revient ou leur plus-value n&apos;est plus à jour. Les rejouer ne change ni tes titres ni ton cash.
      </p>
      {!ouvert ? (
        <GhostButton onClick={() => setOuvert(true)} icon={History}>Voir ce qui changerait</GhostButton>
      ) : (
        <>
          <ul className="mt-3 flex flex-col">
            {utiles.map((l) => (
              <li key={l.ticker} className="border-b border-slate-800/60 last:border-0">
                <label className="flex flex-wrap items-center gap-x-4 gap-y-0.5 py-2 text-xs cursor-pointer">
                  <input type="checkbox" checked={!ecartees.has(l.ticker)} onChange={() => basculer(l.ticker)} className="accent-amber-400" />
                  <span className="min-w-0 flex-1 truncate text-sm text-slate-200">{l.nom}</span>
                  {l.pruApres != null && (
                    <span className="font-data tabular-nums text-slate-400">
                      PRU <AvantApres avant={l.pruAvant} apres={l.pruApres} format={(n) => eur(n, 2)} />
                    </span>
                  )}
                  <span className="font-data tabular-nums text-slate-400">
                    Réalisé <AvantApres avant={l.realiseAvant} apres={l.realiseApres} format={(n) => eurSigne(n)} />
                  </span>
                </label>
              </li>
            ))}
          </ul>
          {impossibles.length > 0 && (
            <details className="mt-2 text-micro text-slate-400">
              <summary className="cursor-pointer">{impossibles.length} action(s) laissée(s) telles quelles</summary>
              <ul className="mt-1 flex flex-col gap-0.5 pl-3">
                {impossibles.map((l) => <li key={l.ticker}><span className="text-slate-200">{l.nom}</span> : {l.raison}</li>)}
              </ul>
            </details>
          )}
          <div className="flex flex-wrap gap-2 mt-3">
            <button
              type="button"
              disabled={choisies.length === 0}
              onClick={valider}
              className="btn-flash rounded-lg bg-amber-300 hover:bg-amber-200 px-3 py-1.5 text-xs font-semibold text-slate-950 disabled:opacity-40"
            >
              Recalculer {choisies.length} action{choisies.length > 1 ? "s" : ""}
            </button>
            <button type="button" onClick={() => setOuvert(false)} className="btn-flash rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-400 hover:text-slate-200">
              Fermer
            </button>
          </div>
        </>
      )}
    </Card>
  );
}
