import { useMemo } from "react";
import { TrendingUp, Info } from "lucide-react";
import { Card, CardLabel, EmptyState, CARD_THEMES } from "../ui";
import AssetLogo from "../AssetLogo";
import { eurSigne, pct, triPosition } from "../../lib/finance";
import { resultatsParLigne } from "../../lib/resultatLignes";
import Explication from "./Explication";

/**
 * Taux de rendement interne de chaque ligne.
 *
 * Le PRU dit ce qu'on a payé, le TRI dit ce que l'argent a rapporté compte tenu
 * de QUAND il a été investi.
 */
export default function TriParLigne({ bourse }) {
  const positions = useMemo(() => bourse?.positions || [], [bourse]);
  const operations = useMemo(() => bourse?.operations || [], [bourse]);
  const lignes = useMemo(
    () =>
      positions
        .map((p) => ({ position: p, ...triPosition(p, operations, { baseline: bourse?.ledgerBaseline }) }))
        .sort((a, b) => (b.tri ?? -Infinity) - (a.tri ?? -Infinity)),
    [positions, operations, bourse]
  );
  // Un taux ne dit pas combien : le même chiffre, en euros, que la carte
  // « Résultat net par ligne ».
  const netParLigne = useMemo(
    () => new Map(resultatsParLigne(operations, positions).map((r) => [r.key, r.netResult])),
    [operations, positions]
  );
  const calculables = lignes.filter((l) => l.tri != null);
  const incomplets = lignes.filter((l) => !l.complet);
  // Journal complet mais série trop courte pour être annualisée : ce n'est pas
  // la même chose qu'un journal troué, et le message doit le dire. Une ligne
  // ouverte il y a trois semaines n'a rien à corriger — il faut attendre.
  const tropJeunes = lignes.filter((l) => l.complet && l.tri == null);

  return (
    <Card accent={CARD_THEMES.violet}>
      <CardLabel icon={TrendingUp}>Rendement annuel par ligne</CardLabel>

      {calculables.length === 0 ? (
        <EmptyState picto="dividendes">
          {tropJeunes.length > 0
            ? `${tropJeunes.length} ligne(s) sont suivies mais trop récentes : un taux par an sur quelques jours n'aurait aucun sens. Il apparaîtra passé trente jours d'ancienneté.`
            : incomplets.length > 0
              ? "Aucune ligne n'a un journal d'opérations complet : le taux ne peut pas être calculé sans le coût d'achat initial."
              : "Ce taux se calcule à partir du journal d'opérations : il apparaîtra dès qu'une ligne aura un historique d'ordres et plus de trente jours d'ancienneté."}
        </EmptyState>
      ) : (
        <ul className="grid grid-cols-1 lg:grid-cols-2 lg:gap-x-8">
          {calculables.map(({ position, tri, approxime }) => (
            <li key={position.id} className="flex items-center gap-2 border-b border-slate-800/60 py-1.5">
              <span aria-hidden="true" className="shrink-0"><AssetLogo ticker={position.ticker} size="xs" /></span>
              <span className="min-w-0 flex-1 truncate text-sm text-slate-200">{position.name || position.ticker}</span>
              {/* Un taux ancré n'est pas un taux mesuré : la date d'achat est
                  inconnue, l'application a pris la plus ancienne trace qu'elle
                  possède. L'écart va toujours dans le même sens — taux
                  surestimé —, le passer sous silence serait présenter comme
                  exact un chiffre qui ne l'est pas. */}
              {approxime && (
                <span
                  className="text-micro text-amber-300/80 border border-amber-400/30 rounded px-1.5 shrink-0"
                  title="Aucun ordre d'achat n'est saisi pour cette ligne : sa date d'achat est estimée à partir de la plus ancienne trace connue. Le taux réel est probablement plus bas."
                >
                  estimé
                </span>
              )}
              <span data-testid={`tri-net-${position.ticker}`} className="shrink-0 font-data tabular-nums text-xs text-slate-400 ghost-blur">
                {eurSigne(netParLigne.get(String(position.ticker || "").trim().toUpperCase()) ?? 0, 0)}
              </span>
              <span className={`w-28 shrink-0 whitespace-nowrap text-right font-data tabular-nums text-sm font-semibold ${tri >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                {pct(tri)} / an
              </span>
            </li>
          ))}
        </ul>
      )}

      {/* Un TRI calculé sur un journal partiel est faux, et spectaculairement
          faux : sans le coût d'achat initial, la série se résume à une petite
          sortie récente suivie de la valeur totale d'aujourd'hui. Mieux vaut
          dire pourquoi le chiffre manque que d'en afficher un flatteur. */}
      {incomplets.length > 0 && (
        <p className="flex items-start gap-1.5 text-micro text-amber-300/90 mt-3">
          <Info size={11} className="shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            Sans taux, faute des ordres d&apos;achat d&apos;origine :{" "}
            {incomplets.map(({ position, quantiteJournal, quantitePosition }, i) => (
              <span key={position.id} className="font-data" title={`${quantiteJournal} titre(s) retracé(s) dans le journal sur ${quantitePosition} détenu(s)`}>
                {i > 0 && ", "}
                {position.ticker} <span className="ghost-blur">({quantiteJournal}/{quantitePosition})</span>
              </span>
            ))}
            . Saisis-les dans « Stratégie &amp; Logs → Opérations ».
          </span>
        </p>
      )}

      {calculables.length > 0 && (
        <Explication>
          <p>
            Taux de rendement interne (TRI) : il tient compte des dates. Deux lignes à « +30 % » n&apos;ont rien à voir si l&apos;une
            a mis six ans et l&apos;autre six mois. Montant = ventes, latent et dividendes, avant impôt.
          </p>
        </Explication>
      )}
    </Card>
  );
}
