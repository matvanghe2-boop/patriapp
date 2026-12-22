import { useState } from "react";
import { CalendarClock, Pause, Play, Plus, Trash2 } from "lucide-react";
import { CarteRepliable, CARD_THEMES } from "./ui";
import AssetLogo from "./AssetLogo";
import { eur, formatDateShort, lireNombre, todayIso, uid } from "../lib/finance";
import { basculerPause, suiviPlan } from "../lib/investissementProgramme";
import { useToast } from "../lib/ToastContext";

const CHAMP = "bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:border-cyan-400/60";

/**
 * Investissement programmé : ce que tu as prévu d'acheter chaque mois, et ce
 * que le journal dit que tu as acheté. Aucun ordre n'est passé d'ici.
 */
export default function InvestissementProgramme({ bourse, setBourse, watchlist = [], replie, onBasculer }) {
  const { showToast } = useToast();
  const plans = Array.isArray(bourse?.plansInvestissement) ? bourse.plansInvestissement : [];
  const [saisie, setSaisie] = useState(null); // { ticker, montant, jour }, null quand le formulaire est fermé

  const choix = new Map();
  for (const p of [...(bourse?.positions || []), ...watchlist]) if (p?.ticker && !choix.has(p.ticker)) choix.set(p.ticker, p.name || p.ticker);

  const ecrire = (suite) => setBourse((b) => ({ ...b, plansInvestissement: suite(b.plansInvestissement || []) }));
  const montant = lireNombre(saisie?.montant) ?? 0;
  const valide = Boolean(saisie?.ticker) && montant > 0;
  const ajouter = (e) => {
    e.preventDefault();
    if (!valide) return;
    const { ticker, jour } = saisie;
    ecrire((l) => [...l, { id: uid(), ticker, nom: choix.get(ticker), montant, jour: Number(jour), debut: todayIso(), actif: true }]);
    setSaisie(null);
  };
  const supprimer = (plan) => {
    ecrire((l) => l.filter((p) => p.id !== plan.id));
    showToast({ message: `Achat programmé supprimé : ${plan.nom}.`, onUndo: () => ecrire((l) => [...l, plan]) });
  };

  const mensuel = plans.filter((p) => p.actif !== false).reduce((s, p) => s + p.montant, 0);

  return (
    <CarteRepliable
      titre="Investissement programmé"
      icon={CalendarClock}
      accent={CARD_THEMES.cyan}
      replie={replie}
      onBasculer={onBasculer}
      resume={plans.length === 0 ? "Aucun achat prévu" : <><span className="ghost-blur">{eur(mensuel)}</span> par mois</>}
    >
      {plans.length === 0 && !saisie && (
        <p className="text-sm text-slate-400">
          Note ce que tu veux acheter chaque mois : tu seras prévenu la veille, et tu verras si tu t&apos;y tiens.
        </p>
      )}

      {plans.length > 0 && (
        <ul className="flex flex-col">
          {plans.map((plan) => {
            const s = suiviPlan(plan, bourse.operations);
            const actif = plan.actif !== false;
            return (
              <li key={plan.id} className={`flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 border-b border-slate-800/60 last:border-0 ${actif ? "" : "opacity-60"}`}>
                <AssetLogo ticker={plan.ticker} name={plan.nom} size="sm" />
                <div className="min-w-0 flex-1 basis-40">
                  <p className="truncate text-sm text-slate-100">{plan.nom}</p>
                  <p className="text-micro text-slate-400">
                    <span className="font-data tabular-nums ghost-blur">{eur(plan.montant)}</span> le {plan.jour} du mois ·{" "}
                    {!actif ? "en pause" : s.oublie ? (
                      <span className="text-amber-300">pas d&apos;achat pour le {formatDateShort(s.oublie)}</span>
                    ) : (
                      `prochain le ${formatDateShort(s.prochaine)}`
                    )}
                  </p>
                </div>
                {s.echeances > 0 && (
                  <p className="order-last basis-full pl-11 text-micro text-slate-400 sm:order-none sm:basis-auto sm:pl-0 sm:text-right">
                    <span className="font-data tabular-nums text-sm text-slate-100 ghost-blur">{eur(s.reel)}</span>
                    <span className="ghost-blur"> sur {eur(s.prevu)} prévus</span>
                    <br />
                    {s.faites} achat{s.faites > 1 ? "s" : ""} sur {s.echeances}
                  </p>
                )}
                <div className="flex items-center">
                  <button
                    type="button"
                    onClick={() => ecrire((l) => l.map((p) => (p.id === plan.id ? basculerPause(p) : p)))}
                    aria-label={`${actif ? "Mettre en pause" : "Reprendre"} l'achat programmé de ${plan.nom}`}
                    className="p-2 text-slate-500 hover:text-slate-200"
                  >
                    {actif ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => supprimer(plan)}
                    aria-label={`Supprimer l'achat programmé de ${plan.nom}`}
                    className="p-2 text-slate-500 hover:text-rose-400"
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {saisie ? (
        <form onSubmit={ajouter} className="mt-3 flex flex-wrap items-end gap-3">
          <label className="text-micro text-slate-400 flex flex-col gap-1 min-w-0 flex-1 basis-44">
            Action
            <select value={saisie.ticker} onChange={(e) => setSaisie((s) => ({ ...s, ticker: e.target.value }))} className={`${CHAMP} w-full`}>
              <option value="">Choisir…</option>
              {[...choix].map(([ticker, nom]) => <option key={ticker} value={ticker}>{nom}</option>)}
            </select>
          </label>
          <label className="text-micro text-slate-400 flex flex-col gap-1">
            Montant par mois (€)
            <input inputMode="decimal" value={saisie.montant} onChange={(e) => setSaisie((s) => ({ ...s, montant: e.target.value }))} placeholder="100" className={`${CHAMP} w-28 font-data tabular-nums`} />
          </label>
          <label className="text-micro text-slate-400 flex flex-col gap-1">
            Jour du mois
            <select value={saisie.jour} onChange={(e) => setSaisie((s) => ({ ...s, jour: e.target.value }))} className={`${CHAMP} font-data tabular-nums`}>
              {Array.from({ length: 31 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
            </select>
          </label>
          <button type="submit" disabled={!valide} className="btn-flash rounded-lg bg-cyan-300 hover:bg-cyan-200 px-3 py-2 text-xs font-semibold text-slate-950 disabled:opacity-40">
            Enregistrer
          </button>
          <button type="button" onClick={() => setSaisie(null)} className="btn-flash rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-400 hover:text-slate-200">
            Annuler
          </button>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setSaisie({ ticker: "", montant: "", jour: "5" })}
          className="btn-flash mt-3 inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 px-3 py-1.5 text-xs text-cyan-200 hover:bg-cyan-500/10"
        >
          <Plus size={13} aria-hidden="true" /> Prévoir un achat
        </button>
      )}
      {plans.length > 0 && (
        <p className="text-micro text-slate-500 mt-3">L&apos;appli ne passe aucun ordre : elle compte les achats de ton journal.</p>
      )}
    </CarteRepliable>
  );
}
