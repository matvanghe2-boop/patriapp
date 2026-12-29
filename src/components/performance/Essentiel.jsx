import { useMemo } from "react";
import { Activity, RefreshCw } from "lucide-react";
import { Card, CardLabel, EmptyState, CARD_THEMES } from "../ui";
import ResultatParLigne from "../ResultatParLigne";
import {
  eur, eurSigne, pct, nombre, computeTWR, computeXIRR, computeTSR, computeRollingPerformance, performanceSurInvesti, filterHistoryByRange, formatDateShort,
  MARKET_BENCHMARKS, MIN_DAYS_FOR_ANNUALIZATION,
} from "../../lib/finance";
import { resultatsParLigne } from "../../lib/resultatLignes";
import ChiffresCles, { tonSigne } from "./ChiffresCles";
import ChoixPeriode, { CHAMP_PERIODE, phrasePeriode } from "./ChoixPeriode";
import CourbeValeur from "./CourbeValeur";
import OutilsHistorique from "./OutilsHistorique";

function BoutonActualiser({ actualiser, enCours }) {
  return (
    <button
      type="button"
      onClick={actualiser}
      disabled={enCours}
      aria-label="Actualiser le suivi"
      title="Actualiser le suivi"
      className="btn-flash shrink-0 flex items-center gap-1.5 text-xs font-medium text-amber-300 hover:text-amber-200 disabled:opacity-40 border border-slate-700 hover:border-amber-400/50 rounded-lg px-2.5 py-1.5"
    >
      <RefreshCw size={14} className={enCours ? "animate-spin" : ""} aria-hidden="true" />
      <span className="hidden sm:inline">{enCours ? "Mise à jour..." : "Actualiser"}</span>
    </button>
  );
}

/** Les trois rendements qui se confondent facilement, et ce qui les sépare. */
function chiffresCles(history, operations) {
  const twr = computeTWR(history);
  const xirr = computeXIRR(history);
  const tsr = computeTSR(history, operations);
  const attente = `Il faut ${MIN_DAYS_FOR_ANNUALIZATION} jours de suivi pour un taux par an${twr ? ` (${Math.round(twr.daysSpan)} pour l'instant)` : ""}.`;
  const parAn = twr?.reliable ? twr.annualizedPct : null;
  const { market, investorAvg } = MARKET_BENCHMARKS.annualReturn;
  return [
    {
      id: "placements", libelle: "Par an, hors versements", valeur: parAn == null ? "—" : pct(parAn), ton: tonSigne(parAn),
      detail: parAn == null ? attente : (
        <>
          Rendement annualisé de tes placements, sans l&apos;effet de tes versements (TWR). Repères : marché actions ≈ {market} %
          par an, investisseur moyen ≈ {nombre(investorAvg)} %.
        </>
      ),
    },
    {
      id: "argent", libelle: "Par an, sur ton argent", valeur: xirr == null ? "—" : pct(xirr), ton: tonSigne(xirr),
      detail: xirr == null ? attente : (
        <>Taux par an de ton argent depuis le début du suivi, selon la date de chaque versement (XIRR). S'il dépasse l'autre taux, tu as versé au bon moment.</>
      ),
    },
    {
      id: "dividendes", libelle: "Part des dividendes", valeur: tsr ? `+${nombre(tsr.withDividends - tsr.withoutDividends)} pts` : "—",
      detail: tsr && (
        <>
          Ce que les dividendes ajoutent depuis le début du suivi : {pct(tsr.withDividends)} avec, {pct(tsr.withoutDividends)} sans.{" "}
          <span className="ghost-blur">{eur(tsr.dividendsInPeriod, 2)}</span> perçus.
        </>
      ),
    },
  ];
}

/** La réponse à « où j'en suis ? » : la courbe, trois taux, et chaque action. */
export default function Essentiel({ bourse, operations, history, historyPerf, assezDHistorique, periode, setPeriode, suivi, bourseHistory, setBourseHistory, recalcul }) {
  const glissantes = useMemo(() => computeRollingPerformance(history), [history]);
  // « Tout » se mesure sur l'argent versé : le suivi a pu commencer après les premiers gains.
  const performances = useMemo(() => glissantes && { ...glissantes, sinceOrigin: performanceSurInvesti(history) }, [glissantes, history]);
  const releves = useMemo(() => filterHistoryByRange(history, periode), [history, periode]);
  const relevesPerf = useMemo(() => filterHistoryByRange(historyPerf, periode), [historyPerf, periode]);
  const chiffres = useMemo(() => chiffresCles(history, operations), [history, operations]);
  const resultats = useMemo(() => resultatsParLigne(operations, bourse.positions, bourse.noms), [operations, bourse.positions, bourse.noms]);

  const dernier = history[history.length - 1];
  const annee = dernier?.date.slice(0, 4);
  const performance = performances?.[CHAMP_PERIODE[periode]];

  return (
    <>
      <Card accent={CARD_THEMES.violet}>
        <div className="flex items-start justify-between gap-3">
          <CardLabel icon={Activity}>{assezDHistorique ? `Performance ${phrasePeriode(periode, annee)}` : "Suivi du portefeuille"}</CardLabel>
          <BoutonActualiser actualiser={suivi.actualiser} enCours={suivi.enCours} />
        </div>

        {!assezDHistorique ? (
          <EmptyState picto="graphique">
            {!dernier
              ? "Aucun suivi encore — le bouton ci-dessus prend le premier relevé."
              : `Suivi démarré le ${formatDateShort(dernier.date)} — reviens dans les prochains jours.`}
          </EmptyState>
        ) : (
          <>
            <p className="flex items-baseline gap-x-3 flex-wrap -mt-1 mb-3">
              <span data-testid="performance-periode" className={`font-display text-3xl ${tonSigne(performance)}`}>
                {performance == null ? "—" : pct(performance)}
              </span>
              <span className="text-xs text-slate-400">
                <span className="ghost-blur font-data tabular-nums text-slate-200">{eur(dernier.valeur)}</span> aujourd&apos;hui, soit{" "}
                <span className={`ghost-blur font-data tabular-nums ${tonSigne(dernier.valeur - dernier.capital)}`}>
                  {eurSigne(dernier.valeur - dernier.capital, 0)}
                </span>{" "}
                pour <span className="ghost-blur font-data tabular-nums">{eur(dernier.capital)}</span> investis
              </span>
            </p>
            <ChoixPeriode periode={periode} setPeriode={setPeriode} annee={annee} performances={performances} />
            {suivi.erreur && <p className="text-micro text-amber-300/80 mt-2">{suivi.erreur}</p>}
            {periode === "MAX" && glissantes?.sinceOrigin != null && (
              <p data-testid="performance-suivi" className="text-micro text-slate-400 mt-2">
                « Tout » : gain total sur l&apos;argent versé, ventes et dividendes compris. Les autres périodes : tes placements
                seuls, hors versements. Mesuré ainsi depuis le début du suivi ({formatDateShort(history[0].date)}) : {pct(glissantes.sinceOrigin)}.
              </p>
            )}
            {performance == null && periode !== "MAX" && (
              <p className="text-micro text-amber-300/90 mt-2">Ton suivi est plus court que cette période : la courbe montre tout ce qui existe.</p>
            )}
            <CourbeValeur releves={releves} relevesPerf={relevesPerf} operations={operations} />
            <div className="mt-4"><ChiffresCles chiffres={chiffres} /></div>
          </>
        )}
      </Card>

      {/* Se calcule sur les positions et le journal, sans attendre un historique de relevés. */}
      <ResultatParLigne lignes={resultats} bourse={bourse} />

      <OutilsHistorique bourse={bourse} bourseHistory={bourseHistory} setBourseHistory={setBourseHistory} recalcul={recalcul} />
    </>
  );
}
