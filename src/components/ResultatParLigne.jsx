import { useMemo, useState } from "react";
import { Check, ChevronDown, Wallet } from "lucide-react";
import { Card, CardLabel, CARD_THEMES } from "./ui";
import AssetLogo from "./AssetLogo";
import { computePeaAge, eur, eurSigne, pct, pctPlain } from "../lib/finance";
import { anneesAvecResultat, apresImpot, resultatsDeLAnnee, totalResultats } from "../lib/resultatLignes";

const estNul = (n) => Math.abs(n) < 0.005;

/** Vert, rouge, ou neutre quand le montant s'arrondit à zéro centime. */
const ton = (n) => (estNul(n) ? "text-slate-500" : n > 0 ? "text-emerald-400" : "text-rose-400");

const Montant = ({ valeur }) => <span className="ghost-blur font-data tabular-nums text-slate-200">{eurSigne(valeur)}</span>;

/** Réalisé, latent et dividendes d'une ligne, sans ce qui vaut zéro. */
function Detail({ ligne }) {
  // Un réalisé net peut cacher une perte : quand les ventes ont été gagnantes
  // ET perdantes, les deux montants sont donnés, même s'ils s'annulent.
  const deuxSens = ligne.gainsRealises > 0 && ligne.pertesRealisees < 0;
  const parts = [["Ventes", ligne.realizedPV], ["Latent", ligne.latentPV], ["Dividendes", ligne.dividendsTotal]].filter(
    ([libelle, v]) => !estNul(v) || (libelle === "Ventes" && deuxSens)
  );
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-0.5 pb-2 pl-9 text-micro text-slate-400">
      {parts.map(([libelle, valeur]) => (
        <span key={libelle}>
          {libelle} <Montant valeur={valeur} />
          {libelle === "Ventes" && deuxSens && (
            <> (gains <Montant valeur={ligne.gainsRealises} />, pertes <Montant valeur={ligne.pertesRealisees} />)</>
          )}
        </span>
      ))}
    </div>
  );
}

/** Une action par rangée : qui, combien, en %. Le détail se déplie au clic. */
function Rangee({ ligne }) {
  const [ouverte, setOuverte] = useState(false);
  return (
    <li className="border-b border-slate-800/60">
      <button
        type="button"
        aria-expanded={ouverte}
        onClick={() => setOuverte((o) => !o)}
        className="btn-flash flex w-full items-center gap-2 py-1.5 text-left hover:bg-slate-800/40"
      >
        <span aria-hidden="true" className="shrink-0"><AssetLogo ticker={ligne.label} size="xs" /></span>
        <span className="flex min-w-0 flex-1 items-center gap-1 text-sm text-slate-200">
          <span className="truncate">{ligne.nom || ligne.label}</span>
          <ChevronDown size={12} aria-hidden="true" className={`shrink-0 text-slate-500 transition-transform ${ouverte ? "rotate-180" : ""}`} />
        </span>
        <span className={`ghost-blur shrink-0 font-data tabular-nums text-sm font-semibold ${ton(ligne.netResult)}`}>
          {eurSigne(ligne.netResult, 0)}
        </span>
        <span className={`w-16 shrink-0 text-right font-data tabular-nums text-xs ${ton(ligne.netResult)}`}>
          {ligne.rendementPct == null ? "—" : pct(ligne.rendementPct, 1)}
        </span>
      </button>
      {ouverte && <Detail ligne={ligne} />}
    </li>
  );
}

const Liste = ({ lignes, nom }) => (
  <ul aria-label={nom} className="grid grid-cols-1 lg:grid-cols-2 lg:gap-x-8">
    {lignes.map((l) => <Rangee key={l.key} ligne={l} />)}
  </ul>
);

/**
 * Résultat net de chaque ligne, en euros — ce qu'elle a rapporté en tout.
 *
 * Remplace « Contribution à la performance par ligne », qui ne montrait que le
 * latent : une ligne allégée avec un gros gain y paraissait médiocre, et une
 * ligne soldée en perte n'y apparaissait plus du tout.
 *
 * Ne dépend d'aucun historique de relevés : la carte est là dès la première
 * ligne, contrairement aux indicateurs qui l'entourent.
 *
 * Deux lectures de plus, sur demande : une année seule (ce qui a été encaissé
 * cette année-là) et le résultat après impôt.
 *
 * Volontairement courte : une rangée par action, en euros ronds. Le tableau à
 * cinq colonnes et ses explications prenaient tout l'écran.
 */
export default function ResultatParLigne({ lignes: toutes, bourse = {} }) {
  const { operations, positions, noms, envelope = "PEA", peaOuverture } = bourse;
  const [annee, setAnnee] = useState(null); // null = depuis le début
  const [net, setNet] = useState(false);
  const [voirVendues, setVoirVendues] = useState(false);

  const annees = useMemo(() => anneesAvecResultat(operations), [operations]);
  // L'année choisie peut disparaître avec l'opération qui la portait.
  const anneeVue = annees.includes(annee) ? annee : null;
  const brutes = useMemo(
    () => (anneeVue ? resultatsDeLAnnee(operations, positions, noms, anneeVue) : toutes),
    [anneeVue, operations, positions, noms, toutes]
  );
  const agePea = computePeaAge(peaOuverture);
  const fisc = apresImpot(brutes, { enveloppe: envelope, dureeAnnees: envelope === "PEA" ? agePea?.years ?? 0 : 0 });
  const lignes = net ? fisc.lignes : brutes;

  if (toutes.length === 0) return null;

  // Du meilleur au moins bon.
  const triees = [...lignes].sort((a, b) => b.netResult - a.netResult);
  const detenues = triees.filter((l) => l.statut === "en_position");
  const vendues = triees.filter((l) => l.statut !== "en_position");
  const total = totalResultats(lignes);
  const bouton = (actif) =>
    `btn-flash rounded-md px-2 py-1 text-xs font-medium ${actif ? "bg-violet-500/20 text-violet-200" : "text-slate-400 hover:text-slate-200"}`;

  return (
    <Card accent={CARD_THEMES.violet}>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div>
          <CardLabel icon={Wallet}>Résultat net par ligne</CardLabel>
          <p data-testid="total-resultat" className="flex items-baseline gap-2">
            <span className={`ghost-blur font-display text-xl ${ton(total.net)}`}>{eurSigne(total.net, 0)}</span>
            {total.rendementPct != null && <span className={`font-data text-xs ${ton(total.net)}`}>{pct(total.rendementPct, 1)}</span>}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {annees.length > 0 && (
            <div role="group" aria-label="Période du résultat" className="flex flex-wrap gap-0.5">
              {[null, ...annees].map((a) => (
                <button key={a ?? "tout"} type="button" aria-pressed={anneeVue === a} onClick={() => setAnnee(a)} className={bouton(anneeVue === a)}>
                  {a ?? "Tout"}
                </button>
              ))}
            </div>
          )}
          {/* Une autre question que l'année : à part, avec sa case. */}
          <button
            type="button"
            aria-pressed={net}
            onClick={() => setNet((n) => !n)}
            className={`btn-flash sm:ml-2 flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
              net ? "border-violet-500/50 bg-violet-500/20 text-violet-200" : "border-slate-700 text-slate-400 hover:text-slate-200"
            }`}
          >
            <span aria-hidden="true" className={`flex h-3 w-3 items-center justify-center rounded-[3px] border ${net ? "border-violet-300 bg-violet-400 text-slate-950" : "border-slate-500"}`}>
              {net && <Check size={10} strokeWidth={3} />}
            </span>
            Après impôt
          </button>
        </div>
      </div>

      {net && (
        <p className="text-micro text-slate-400 mt-1">
          {fisc.regime ? (
            <>
              Impôt estimé : <span className="ghost-blur text-slate-200">{eur(fisc.impot, 0)}</span> ({pctPlain(fisc.tauxPct, 1)} du gain).
              {envelope === "PEA" && " Dû seulement si tu retires l'argent du PEA."}
              {envelope === "PEA" && !agePea && " Date d'ouverture inconnue : moins de 5 ans supposés."}
            </>
          ) : (
            "Pas de gain au total : aucun impôt."
          )}
        </p>
      )}

      <div className="mt-2">
        {detenues.length > 0 && <Liste lignes={detenues} nom="Actions en portefeuille" />}
        {vendues.length > 0 && (
          <>
            <button
              type="button"
              aria-expanded={voirVendues}
              onClick={() => setVoirVendues((v) => !v)}
              className="btn-flash flex w-full items-center gap-2 py-2 text-left text-xs text-slate-400 hover:text-slate-200"
            >
              <ChevronDown size={14} aria-hidden="true" className={`shrink-0 transition-transform ${voirVendues ? "rotate-180" : ""}`} />
              <span className="flex-1">Actions vendues ({vendues.length})</span>
              <span className={`ghost-blur font-data tabular-nums ${ton(totalResultats(vendues).net)}`}>
                {eurSigne(totalResultats(vendues).net, 0)}
              </span>
              <span className="w-16" aria-hidden="true" />
            </button>
            {voirVendues && <Liste lignes={vendues} nom="Actions vendues" />}
          </>
        )}
      </div>

      <p className="text-micro text-slate-500 mt-2">
        {anneeVue ? `Ventes et dividendes encaissés en ${anneeVue}, frais compris.` : "Ventes, latent et dividendes, frais compris."}
      </p>
    </Card>
  );
}
