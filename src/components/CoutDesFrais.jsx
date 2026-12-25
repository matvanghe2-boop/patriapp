import { useMemo, useState } from "react";
import { Receipt } from "lucide-react";
import { Card, CardLabel, CARD_THEMES } from "./ui";
import { eur, pctPlain } from "../lib/finance";
import { coutDesFrais } from "../lib/performanceComparee";
import { REPERES_TAUX, TAUX_PAR_DEFAUT, tauxAuChoix } from "../lib/tauxProjection";
import ChoixTaux from "./ChoixTaux";
import Explication from "./performance/Explication";

/**
 * Le vrai coût des frais : ce qu'ils auraient rapporté s'ils étaient restés
 * investis.
 *
 * Le ratio « frais / performance » disait combien les frais mordaient sur le
 * gain ; il ne disait pas ce qu'ils coûtent à long terme. Un euro de frais
 * aujourd'hui est un euro qui ne compose plus — et c'est ce manque, pas
 * l'euro, qui pèse sur vingt ans.
 */
export default function CoutDesFrais({ operations = [], rendementAnnuelPct = null, partDuGainPct = null }) {
  const [choix, setChoix] = useState(TAUX_PAR_DEFAUT);
  // Un rendement négatif ne se prolonge pas : il compte comme non mesurable, dans `coutDesFrais` aussi.
  const taux = useMemo(() => tauxAuChoix(REPERES_TAUX.placement, rendementAnnuelPct > 0 ? rendementAnnuelPct : null), [rendementAnnuelPct]);
  const retenu = taux.find((t) => t.id === choix) ?? taux[0];
  const cout = useMemo(() => coutDesFrais(operations, retenu.taux), [operations, retenu.taux]);
  if (cout.frais <= 0) return null;

  return (
    <Card accent={CARD_THEMES.violet}>
      <CardLabel icon={Receipt}>Le vrai coût de tes frais</CardLabel>
      <p className="flex items-baseline gap-x-2 flex-wrap">
        <span className="font-display text-2xl text-rose-300 ghost-blur">{eur(cout.frais)}</span>
        <span className="text-xs text-slate-400">
          de courtage{cout.nbOrdres > 0 && <> sur {cout.nbOrdres} ordre{cout.nbOrdres > 1 ? "s" : ""}</>}
          {partDuGainPct != null && <>, soit {pctPlain(partDuGainPct)} de tes gains</>}
        </span>
      </p>
      <p className="text-sm text-slate-300 mt-2">
        Investis à {pctPlain(cout.taux, retenu.id === "mesure" ? 1 : 0)} par an, ils vaudraient{" "}
        {cout.projections.map((p, i) => (
          <span key={p.ans}>
            {i > 0 && " et "}
            <span className="font-data tabular-nums ghost-blur">{eur(p.valeur)}</span> dans {p.ans} ans
          </span>
        ))}
        .
      </p>
      <ChoixTaux taux={taux} choix={retenu.id} onChoisir={setChoix} libelle="Rendement de la projection" />
      <Explication>
        {cout.fraisMoyenParOrdre != null && (
          <p>
            <span className="ghost-blur">{eur(cout.fraisMoyenParOrdre, 2)}</span> par ordre en moyenne
            {cout.fraisSurVolumePct != null && <>, {pctPlain(cout.fraisSurVolumePct, 2)} des montants achetés et vendus</>}.
          </p>
        )}
        <p>
          « Prudent » et « Moyen » sont des hypothèses rondes. « Le tien » prolonge ton rendement annualisé mesuré : après une bonne année,
          il promet trop.{taux.length < 3 && " Il n'apparaît pas encore : ton historique ne permet pas de le mesurer."} Dans tous les cas, ce
          n&apos;est pas une perte certaine : le chiffre dit le prix d&apos;un ordre de plus.
        </p>
      </Explication>
    </Card>
  );
}
