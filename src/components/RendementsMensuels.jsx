import { useMemo } from "react";
import { Grid3x3 } from "lucide-react";
import { Card, CardLabel, CARD_THEMES } from "./ui";
import { pct } from "../lib/finance";
import { rendementsMensuels } from "../lib/performanceComparee";
import Explication from "./performance/Explication";

/**
 * Rendements mois par mois, une ligne par année.
 *
 * Le calendrier du Dashboard montre le patrimoine jour par jour, versements
 * compris ; cette grille montre la PERFORMANCE du portefeuille, versements
 * neutralisés. C'est la vue qui fait voir qu'une année « à +8 % » a pu
 * traverser trois mois rouges d'affilée.
 */

const MOIS = ["Janv.", "Févr.", "Mars", "Avr.", "Mai", "Juin", "Juil.", "Août", "Sept.", "Oct.", "Nov.", "Déc."];

/** Couleur d'une case : intensité proportionnelle, plafonnée à ±8 %. */
function fond(pctValeur) {
  if (!Number.isFinite(pctValeur)) return undefined;
  const intensite = Math.min(1, Math.abs(pctValeur) / 8) * 0.55 + 0.08;
  return pctValeur >= 0 ? `rgba(52, 211, 153, ${intensite})` : `rgba(251, 113, 133, ${intensite})`;
}

const nomComplet = (annee, i) => new Date(Date.UTC(annee, i, 15)).toLocaleDateString("fr-FR", { month: "long", year: "numeric" });

export default function RendementsMensuels({ history = [] }) {
  const annees = useMemo(() => rendementsMensuels(history), [history]);
  if (annees.length === 0) return null;

  return (
    <Card accent={CARD_THEMES.violet}>
      <CardLabel icon={Grid3x3}>Rendements mois par mois</CardLabel>
      {/* Un bloc par année : en tableau, les derniers mois et le total sortaient
          de l'écran d'un téléphone. */}
      <div className="flex flex-col gap-4 mt-1">
        {[...annees].sort((a, b) => b.annee - a.annee).map((a) => (
          <div key={a.annee}>
            <p className="flex items-baseline gap-2 mb-1.5">
              <span className="font-data text-sm text-slate-200">{a.annee}</span>
              <span className={`font-data tabular-nums text-sm font-semibold ${a.total >= 0 ? "text-emerald-400" : "text-rose-400"}`}>{pct(a.total, 1)}</span>
            </p>
            <ul className="grid grid-cols-6 lg:grid-cols-12 gap-[3px]" aria-label={`Rendements de ${a.annee}`}>
              {MOIS.map((m, i) => {
                const c = a.mois[i + 1];
                return (
                  <li
                    key={m}
                    className={`rounded px-0.5 py-1 text-center text-micro ${c ? "" : "bg-slate-800/30"}`}
                    style={{ background: fond(c?.pct) }}
                    title={c?.partiel ? "Mois couvert en partie seulement par l'historique" : undefined}
                  >
                    <span className={`block ${c ? "text-slate-200" : "text-slate-400"}`} aria-hidden="true">{m}</span>
                    <span className="sr-only">{nomComplet(a.annee, i)} : </span>
                    <span className={`block font-data tabular-nums ${c ? "text-slate-100" : "text-slate-500"} ${c?.partiel ? "italic" : ""}`}>
                      {c ? pct(c.pct, 1) : "—"}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      <Explication>
        <p>
          Versements et retraits neutralisés : chaque case mesure ce que le marché a fait de l&apos;argent présent. En
          italique, un mois que l&apos;historique ne couvre qu&apos;en partie.
        </p>
      </Explication>
    </Card>
  );
}
