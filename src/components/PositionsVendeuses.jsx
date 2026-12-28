import { useEffect, useMemo, useState } from "react";
import { TrendingDown } from "lucide-react";
import { Card, CARD_THEMES, CardLabel } from "./ui";
import { GrapheVad } from "./graphes";
import { chargerVad, coteAParis, plusHaut, serieQuotidienne } from "../lib/vad";
import { nombreFr } from "../../shared/analyse/format.js";

const PERIODES = [[365, "1 an"], [1095, "3 ans"], [1825, "5 ans"]];
const dateLongue = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });

const HORS_AMF = "l'AMF ne les publie pas pour cette société, qui relève d'un autre régulateur.";

/** La plus courte période où il s'est passé quelque chose : une courbe plate à zéro n'apprend rien. */
function periodeUtile(historique) {
  if (!historique) return PERIODES[0][0];
  const [jours] = PERIODES.find(([j]) => plusHaut(serieQuotidienne(historique, j)).pct > 0) ?? PERIODES.at(-1);
  return jours;
}

/**
 * Positions vendeuses déclarées sur un titre, et leur courbe.
 *
 * `donnees` quand l'écran les a déjà (dossier d'analyse) ; sinon `symbole`, et
 * elles sont lues ici.
 */
export default function PositionsVendeuses({ symbole, donnees }) {
  const [lues, setLues] = useState(null);
  useEffect(() => {
    if (donnees || !symbole) return undefined;
    let annule = false;
    chargerVad(symbole).then((d) => !annule && setLues({ symbole, d }));
    return () => {
      annule = true;
    };
  }, [symbole, donnees]);

  const d = donnees ?? (lues?.symbole === symbole ? lues.d : null);
  // La hauteur de la courbe est réservée dès l'attente : rien ne saute à l'arrivée.
  if (!d) return <p className="min-h-[15rem] text-micro text-slate-500">Lecture des déclarations à l&apos;AMF…</p>;
  if (d.etat === "horsPerimetre") return <p className="mt-1 text-micro text-slate-500">{HORS_AMF[0].toUpperCase() + HORS_AMF.slice(1)}</p>;
  if (d.etat !== "ok") return <p className="mt-1 text-micro text-amber-300/90">{`L'AMF n'a pas répondu (${d.raison}). Ce n'est pas une absence de signal.`}</p>;
  return <Vue d={d} />;
}

function Vue({ d }) {
  const [jours, setJours] = useState(() => periodeUtile(d.historique));
  const paliers = d.historique?.paliers ?? [];
  const points = useMemo(() => (d.historique?.paliers?.length ? serieQuotidienne(d.historique, jours) : []), [d, jours]);

  if (!paliers.some(([, pct]) => pct > 0)) {
    return <p className="mt-1 text-xs text-slate-400">{"Aucun fonds n'a déclaré de position d'au moins 0,5 % du capital en cinq ans."}</p>;
  }
  const periode = PERIODES.find(([j]) => j === jours)[1];
  const haut = plusHaut(points);
  const n = d.positions.length;
  const phrase = n > 0
    ? `${n} fonds ${n > 1 ? "parient" : "parie"} sur la baisse : ${nombreFr(d.totalPct, 2)} % du capital vendu à découvert.`
    : `Aucun fonds ne déclare plus de position depuis le ${dateLongue(paliers.at(-1)[0])}.`;
  const sommet = haut.pct > 0 ? `Plus haut sur ${periode} : ${nombreFr(haut.pct, 2)} %, le ${dateLongue(haut.date)}.` : `Aucune position déclarée sur ${periode}.`;

  return (
    <>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-300">{phrase}</p>
        <div role="group" aria-label="Période de la courbe" className="flex gap-0.5 rounded-lg border border-slate-800 bg-slate-950/60 p-0.5">
          {PERIODES.map(([j, libelle]) => (
            <button
              key={j} type="button" aria-pressed={jours === j} onClick={() => setJours(j)}
              className={`btn-flash rounded-md px-2 py-1 text-micro font-medium ${jours === j ? "bg-violet-500/20 text-violet-200" : "text-slate-400 hover:text-slate-200"}`}
            >
              {libelle}
            </button>
          ))}
        </div>
      </div>
      {haut.pct > 0 && (
        <div className="mt-2 h-36" role="img" aria-label={`Part du capital vendue à découvert sur ${periode}. ${sommet}`}>
          <GrapheVad points={points} />
        </div>
      )}
      <p className="mt-1 text-micro text-slate-400">{sommet}</p>
      {n > 0 && (
        <ul className="mt-3 flex flex-col gap-1">
          <li className="text-micro text-slate-500">Déclarées à ce jour :</li>
          {d.positions.slice(0, 4).map((p) => (
            <li key={p.detenteur} className="flex justify-between gap-3 text-micro text-slate-400">
              <span>{p.detenteur}</span>
              <span className="shrink-0 font-data tabular-nums">{nombreFr(p.pct, 2)} %</span>
            </li>
          ))}
          {n > 4 && <li className="text-micro text-slate-500">et {n - 4} autre{n > 5 ? "s" : ""}</li>}
        </ul>
      )}
      <p className="mt-2 text-micro text-slate-500">
        Déclarations publiques à l&apos;AMF. Sous 0,5 % du capital, un fonds ne déclare rien : le vrai total peut être plus élevé.
      </p>
    </>
  );
}

/** La même chose en carte, pour la fiche Marché. Hors de l'AMF, une ligne suffit. */
export function CarteVad({ symbole }) {
  if (!coteAParis(symbole)) return <p className="px-1 text-micro text-slate-500">Positions vendeuses (VAD) : {HORS_AMF}</p>;
  return (
    <Card accent={CARD_THEMES.violet}>
      <CardLabel icon={TrendingDown}>Positions vendeuses (VAD)</CardLabel>
      <PositionsVendeuses symbole={symbole} />
    </Card>
  );
}
