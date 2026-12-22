import { useMemo } from "react";
import { Receipt } from "lucide-react";
import { Card, CardLabel, CARD_THEMES } from "./ui";
import { eur, pctPlain } from "../lib/finance";
import { coutDesFrais } from "../lib/performanceComparee";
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
  const cout = useMemo(() => coutDesFrais(operations, rendementAnnuelPct), [operations, rendementAnnuelPct]);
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
        Investis à {pctPlain(cout.taux, cout.tauxMesure ? 1 : 0)} par an, ils vaudraient{" "}
        {cout.projections.map((p, i) => (
          <span key={p.ans}>
            {i > 0 && " et "}
            <span className="font-data tabular-nums ghost-blur">{eur(p.valeur)}</span> dans {p.ans} ans
          </span>
        ))}
        .
      </p>
      <Explication>
        {cout.fraisMoyenParOrdre != null && (
          <p>
            <span className="ghost-blur">{eur(cout.fraisMoyenParOrdre, 2)}</span> par ordre en moyenne
            {cout.fraisSurVolumePct != null && <>, {pctPlain(cout.fraisSurVolumePct, 2)} des montants achetés et vendus</>}.
          </p>
        )}
        <p>
          Projection à{" "}
          {cout.tauxMesure ? (
            <>ton rendement annualisé mesuré ({pctPlain(cout.taux, 1)} par an)</>
          ) : (
            <>{pctPlain(cout.taux, 0)} par an — une hypothèse, faute d&apos;un rendement mesurable sur ton historique</>
          )}
          . Pas une perte certaine : elle dit le prix d&apos;un ordre de plus.
        </p>
      </Explication>
    </Card>
  );
}
