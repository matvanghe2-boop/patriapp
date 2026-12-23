import { Suspense, useMemo } from "react";
import { CalendarRange } from "lucide-react";
import { Card, CardLabel, CARD_THEMES } from "./ui";
import { eur } from "../lib/finance";
import { calendrierRevenus } from "../lib/revenusPassifs";
import { todayIso } from "../lib/finance";
import { GrapheRevenus } from "./graphes";

/**
 * Ce qui tombera sur le compte, mois par mois, sur les douze prochains mois.
 *
 * Le suivi des dividendes projetait déjà sur cinq ou dix ans ; il ne disait
 * pas ce qui arrive en mars. Or c'est la question pratique : quand les
 * revenus tombent-ils, et quels mois sont creux ?
 */

export default function CalendrierRevenus({ bourse, livrets = [] }) {
  const calendrier = useMemo(
    () =>
      calendrierRevenus({
        positions: bourse?.positions || [],
        enveloppe: bourse?.envelope || "PEA",
        livrets,
        aujourdhui: todayIso(),
      }),
    [bourse, livrets]
  );

  const donnees = calendrier.mois.map((m) => ({
    ...m,
    libelleLong: new Date(`${m.cle}-15T12:00:00Z`).toLocaleDateString("fr-FR", { month: "long", year: "numeric" }),
  }));
  const plusCreux = calendrier.total > 0 ? donnees.filter((m) => m.dividendes + m.interets === 0).length : null;

  return (
    <Card accent={CARD_THEMES.emerald}>
      <CardLabel icon={CalendarRange}>Revenus des 12 prochains mois</CardLabel>

      {calendrier.total <= 0 && calendrier.inconnu <= 0 ? (
        <p className="text-micro text-slate-500 mt-1">
          Aucun revenu attendu : actualise les cours pour récupérer le dividende et le calendrier de tes
          actions, et renseigne le taux de tes livrets.
        </p>
      ) : (
        <>
          <p className="text-micro text-slate-500 mt-1">
            <span className="font-data tabular-nums text-slate-200 ghost-blur">{eur(calendrier.total)}</span>{" "}
            attendus
            {plusCreux > 0 && <> · {plusCreux} mois sans aucun revenu</>}
          </p>
          <div style={{ height: 170 }} className="mt-2 ghost-blur">
            <Suspense fallback={null}>
              <GrapheRevenus donnees={donnees} />
            </Suspense>
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1">
            <span className="flex items-center gap-1.5 text-micro text-slate-500">
              <span className="w-2 h-2 rounded-sm bg-emerald-400" /> Dividendes nets
            </span>
            <span className="flex items-center gap-1.5 text-micro text-slate-500">
              <span className="w-2 h-2 rounded-sm bg-indigo-400" /> Intérêts des livrets (crédités au 31 décembre)
            </span>
          </div>
          <p className="text-micro text-slate-500 mt-2">
            Mois de détachement observés l&apos;an dernier ; le versement suit de quelques jours. Une projection,
            pas une promesse : un dividende peut être réduit ou décalé.
          </p>
          {calendrier.inconnu > 0 && (
            <p className="text-micro text-amber-300/90 mt-1">
              <span className="ghost-blur">{eur(calendrier.inconnu)}</span> de dividendes sans calendrier connu (
              {calendrier.lignesInconnues.join(", ")}) : actualise les cours pour le récupérer. Ils ne sont pas
              répartis au jugé.
            </p>
          )}
        </>
      )}
    </Card>
  );
}
