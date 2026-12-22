import { useMemo, useRef } from "react";
import { Activity, Scale, Gauge, Coins, ListChecks } from "lucide-react";
import OngletsGlissants from "./OngletsGlissants";
import SuiviDividendes from "./SuiviDividendes";
import CoutDesFrais from "./CoutDesFrais";
import MesDecisions from "./MesDecisions";
import Essentiel from "./performance/Essentiel";
import Comparer from "./performance/Comparer";
import Risque from "./performance/Risque";
import TriParLigne from "./performance/TriParLigne";
import { avecIndicePerformance, computeFeeEfficiency, computeInvestedCapital, computeTWR, investedCapitalAsOf } from "../lib/finance";
import { usePartie } from "../lib/useHashRoute";

const PARTIES = [
  { id: "essentiel", libelle: "Essentiel", icone: Activity },
  { id: "comparer", libelle: "Comparer", icone: Scale },
  { id: "risque", libelle: "Risque", icone: Gauge },
  { id: "dividendes", libelle: "Dividendes", icone: Coins },
  { id: "choix", libelle: "Mes choix", icone: ListChecks },
];
const IDS = PARTIES.map((p) => p.id);

/** « Mes ordres étaient-ils bons ? » : ventes, achats, taux par ligne, frais. */
function MesChoix({ bourse, operations, history, gainLatent }) {
  const twr = useMemo(() => computeTWR(history), [history]);
  const frais = useMemo(() => computeFeeEfficiency(operations, gainLatent), [operations, gainLatent]);
  return (
    <>
      <MesDecisions bourse={bourse} />
      <TriParLigne bourse={bourse} />
      <CoutDesFrais
        operations={operations}
        rendementAnnuelPct={twr?.reliable ? twr.annualizedPct : null}
        partDuGainPct={frais.totalGain > 0 ? frais.ratioPct : null}
      />
    </>
  );
}

/**
 * Onglet « Performance » de PEA & Bourse, en cinq parties.
 *
 * Il empilait quinze cartes : près de dix écrans de téléphone, avec les outils
 * de réparation avant le premier chiffre. Chaque partie répond à UNE question,
 * et seule celle qu'on regarde est montée — donc calculée, et chargée quand
 * elle demande des cours.
 */
export default function PerformanceTab({
  bourse, bourseHistory, setBourseHistory, bourseGainAbs, trackLoading, trackError, captureSnapshot,
  hasEnoughHistory, hasEnoughBase100, perfRange, setPerfRange, selectedBenchmarks, setSelectedBenchmarks,
  apercuRecalcul, recalculEnCours, onPreparerRecalcul, onValiderRecalcul, onAnnulerRecalcul,
}) {
  const [partie, setPartie] = usePartie(IDS, "essentiel");
  const haut = useRef(null);
  // Changer de partie en milieu de page montrait le milieu de la suivante.
  const changer = (id) => {
    setPartie(id);
    if (haut.current?.getBoundingClientRect().top < 0) haut.current.scrollIntoView?.({ block: "start" });
  };

  // Mémoïsé : `|| []` produit un tableau neuf à chaque rendu et invalidait
  // les useMemo qui en dépendent.
  const operations = useMemo(() => bourse.operations || [], [bourse]);

  // La courbe « Investi » est recalculée à l'affichage à partir du journal
  // d'opérations, pour TOUS les points de l'historique — y compris ceux
  // enregistrés avant le correctif, qui portent encore l'ancien
  // `Σ quantité × PRU + cash` et faisaient plonger la courbe à chaque vente.
  const history = useMemo(() => {
    const invested = computeInvestedCapital(bourse);
    return (bourseHistory || []).map((h) => ({ ...h, capital: Math.round(investedCapitalAsOf(invested, h.date)) }));
  }, [bourseHistory, bourse]);

  /*
   * Même historique, mais la `valeur` y est remplacée par l'indice de
   * performance neutralisé des versements et retraits.
   *
   * C'est lui qu'il faut aux graphiques qui parlent de PERFORMANCE — base 100
   * face aux indices, écart, baisses. Tracés sur la valeur brute, ils lisaient
   * un versement de 2 000 € comme un bond de +14 % et une surperformance
   * soudaine. La courbe de valeur, elle, garde les euros.
   */
  const historyPerf = useMemo(() => avecIndicePerformance(history).map((h) => ({ ...h, valeur: h.indice })), [history]);

  return (
    <>
      <div ref={haut} className="!mb-0 h-0 scroll-mt-[3.8rem]" aria-hidden="true" />
      <OngletsGlissants
        className="teinte-violet onglets-parties"
        ariaLabel="Parties de Performance"
        actif={partie}
        onChange={changer}
        avecPanneaux
        onglets={PARTIES}
      />

      <div role="tabpanel" id={`panneau-${partie}`} aria-labelledby={`onglet-${partie}`} className="space-y-4 sm:space-y-6">
        {partie === "essentiel" && (
          <Essentiel
            bourse={bourse}
            operations={operations}
            history={history}
            historyPerf={historyPerf}
            assezDHistorique={hasEnoughHistory}
            periode={perfRange}
            setPeriode={setPerfRange}
            suivi={{ actualiser: () => captureSnapshot(false), enCours: trackLoading, erreur: trackError }}
            bourseHistory={bourseHistory || []}
            setBourseHistory={setBourseHistory}
            recalcul={{
              apercu: apercuRecalcul, enCours: recalculEnCours,
              onPreparer: onPreparerRecalcul, onValider: onValiderRecalcul, onAnnuler: onAnnulerRecalcul,
            }}
          />
        )}
        {partie === "comparer" && (
          <Comparer
            history={history}
            historyPerf={historyPerf}
            assez={hasEnoughBase100}
            periode={perfRange}
            setPeriode={setPerfRange}
            choisis={selectedBenchmarks}
            setChoisis={setSelectedBenchmarks}
          />
        )}
        {partie === "risque" && <Risque history={history} historyPerf={historyPerf} assez={hasEnoughHistory} />}
        {partie === "dividendes" && <SuiviDividendes bourse={bourse} />}
        {partie === "choix" && <MesChoix bourse={bourse} operations={operations} history={history} gainLatent={bourseGainAbs} />}
      </div>
    </>
  );
}
