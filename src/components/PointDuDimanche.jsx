import { useMemo } from "react";
import { CalendarDays, Coins, TrendingDown, TrendingUp } from "lucide-react";
import { Card, CardLabel, CARD_THEMES } from "./ui";
import { eur, pct, todayIso } from "../lib/finance";
import { dimancheDuPoint, pointDeLaSemaine } from "../lib/semaine";
import { usePersistentState } from "../lib/storage";

const jourCourt = (iso) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/**
 * Le point du dimanche : la semaine écoulée et celle qui vient.
 *
 * Visible le dimanche et le lundi, au-dessus du briefing. Tout est calculé sur
 * l'appareil à partir de ce qui y est déjà ; sans rien à dire, pas de carte.
 */
export default function PointDuDimanche({ historyPast, patrimoineNet, bourse, livrets, contracts, objectifs, evenements }) {
  const [agenda] = usePersistentState("agendaReglages", { departement: "" });
  const departement = agenda?.departement || null;
  const dimanche = dimancheDuPoint(todayIso());
  const point = useMemo(
    () =>
      dimanche &&
      pointDeLaSemaine(
        { historyPast, patrimoineNet, operations: bourse?.operations, bourse, livrets, contracts, objectifs, evenements, departement },
        dimanche
      ),
    [dimanche, historyPast, patrimoineNet, bourse, livrets, contracts, objectifs, evenements, departement]
  );
  if (!point) return null;
  const { variation, dividendes, echeances } = point;
  if (!variation && dividendes.lignes.length === 0 && echeances.length === 0) return null;

  const hausse = !variation || variation.euros >= 0;
  // À l'euro près : une flèche verte devant « +0 € » annoncerait un gain qui n'existe pas.
  const stable = variation && Math.abs(variation.euros) < 0.5;
  const Fleche = hausse ? TrendingUp : TrendingDown;
  return (
    <Card accent={CARD_THEMES.emerald}>
      <CardLabel icon={CalendarDays}>Le point du dimanche</CardLabel>
      {stable && <p className="text-sm text-slate-300">Ton patrimoine n&apos;a pas bougé cette semaine.</p>}
      {variation && !stable && (
        <p className="flex items-baseline gap-x-2 flex-wrap">
          <span className={`font-display text-2xl ${hausse ? "text-emerald-400" : "text-rose-400"}`}>
            <Fleche size={18} aria-hidden="true" className="inline mr-1.5 -mt-1" />
            {pct(variation.pct, 1)}
          </span>
          <span className="text-xs text-slate-400">
            sur la semaine, <span className="ghost-blur font-data tabular-nums text-slate-200">{hausse ? "+" : "−"}{eur(Math.abs(variation.euros))}</span>
          </span>
        </p>
      )}
      {dividendes.lignes.length > 0 && (
        <p className="mt-2 flex items-center gap-2 text-sm text-slate-300">
          <Coins size={14} aria-hidden="true" className="shrink-0 text-emerald-400" />
          <span>
            <span className="ghost-blur font-data tabular-nums">{eur(dividendes.total, 2)}</span> de dividende{dividendes.lignes.length > 1 ? "s" : ""}
          </span>
        </p>
      )}
      <div className="mt-3 border-t border-slate-800 pt-3">
        <h3 className="text-micro uppercase tracking-wider text-slate-500">À l&apos;agenda, sept jours</h3>
        {echeances.length === 0 ? (
          <p className="mt-1 text-sm text-slate-400">Aucune échéance.</p>
        ) : (
          <ul className="mt-1.5 flex flex-col gap-1.5">
            {echeances.map((e) => (
              <li key={e.id} className="flex items-baseline gap-3 text-sm text-slate-200">
                <span className="w-24 shrink-0 whitespace-nowrap text-xs text-slate-400">{jourCourt(e.date)}</span>
                <span className="min-w-0">{e.texte}{e.estimee && <span className="text-slate-500"> (date estimée)</span>}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}
