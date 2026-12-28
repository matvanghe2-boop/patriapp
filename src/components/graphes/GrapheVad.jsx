import { useMemo } from "react";
import { Area, AreaChart, CartesianGrid, ReferenceDot, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { sansColonnes } from "../../lib/axeDeDates";
import { debutsDeMois } from "../../lib/vad";
import { nombreFr } from "../../../shared/analyse/format.js";

/** Lisible sur fond clair comme sur fond sombre, et distinct du violet des cours. */
const COULEUR = "#0284c7";
const jour = (iso, options) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("fr-FR", options);

function Infobulle({ active, payload }) {
  const p = active && payload?.[0]?.payload;
  if (!p) return null;
  return (
    <div className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-micro shadow-xl">
      <div className="text-slate-400">{jour(p.date, { day: "numeric", month: "short", year: "numeric" })}</div>
      {/* Sous le seuil, on ne sait pas : « 0,00 % » affirmerait qu'il n'y a personne. */}
      <div className="text-slate-100">
        {p.fonds > 0 ? `${nombreFr(p.pct, 2)} %, ${p.fonds} fonds` : "Aucune déclaration"}
      </div>
    </div>
  );
}

/** Part du capital vendue à découvert, en marches : elle ne bouge qu'à une déclaration. */
export default function GrapheVad({ points }) {
  const dernier = points.at(-1);
  const dates = useMemo(() => debutsDeMois(points.map((p) => p.date)), [points]);
  const axe = { tick: { fill: "rgb(var(--c-slate-500))", fontSize: 10 }, axisLine: false, tickLine: false };
  return (
    <ResponsiveContainer width="100%" height="100%">
      {/* Le cadre dit déjà la courbe aux lecteurs d'écran ; sans cela, la toucher l'entoure d'un trait blanc. */}
      <AreaChart accessibilityLayer={false} data={points} margin={{ top: 8, right: 6, bottom: 0, left: 0 }}>
        <CartesianGrid stroke="rgb(var(--c-slate-800))" vertical={false} verticalCoordinatesGenerator={sansColonnes} />
        <XAxis dataKey="date" ticks={dates} {...axe} minTickGap={12} interval="equidistantPreserveStart" tickFormatter={(d) => jour(d, { month: "short", year: "2-digit" })} />
        <YAxis {...axe} width={40} tickCount={4} domain={[0, "auto"]} tickFormatter={(v) => `${nombreFr(v, Number.isInteger(v) ? 0 : 1)}\u00a0%`} />
        <Tooltip content={<Infobulle />} cursor={{ stroke: "rgb(var(--c-slate-500))" }} isAnimationActive={false} />
        <Area type="stepAfter" dataKey="pct" stroke={COULEUR} strokeWidth={2} fill={COULEUR} fillOpacity={0.12} dot={false} isAnimationActive={false} />
        <ReferenceDot x={dernier.date} y={dernier.pct} r={4} fill={COULEUR} stroke="rgb(var(--c-slate-900))" strokeWidth={2} />
      </AreaChart>
    </ResponsiveContainer>
  );
}
