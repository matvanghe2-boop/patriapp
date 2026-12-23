import { ResponsiveContainer, BarChart, Bar, Cell, XAxis, YAxis, Tooltip } from "recharts";
import { eur, compact } from "../../lib/finance";

function Infobulle({ active, payload }) {
  if (!active || !payload?.length) return null;
  const b = payload[0]?.payload;
  if (!b) return null;
  const signe = b.type === "total" || b.valeur === 0 ? "" : b.valeur > 0 ? "+" : "−";
  return (
    <div className="rounded-lg border border-slate-700 bg-slate-950/95 px-2.5 py-2 text-micro shadow-xl">
      <div className="text-slate-300">{b.libelle}</div>
      <div className="font-data tabular-nums text-slate-100">
        {signe}
        {eur(Math.abs(b.valeur))}
      </div>
    </div>
  );
}

/** Les barres de CascadeMensuelle. À part, pour que recharts ne retarde pas l'ouverture. */
export default function GrapheCascade({ barres, couleurs }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={barres} margin={{ top: 8, right: 4, bottom: 4, left: 4 }}>
        <XAxis
          dataKey="court"
          tick={{ fill: "#64748b", fontSize: 10 }}
          axisLine={false}
          tickLine={false}
          interval={0}
        />
        <YAxis
          tick={{ fill: "#475569", fontSize: 10 }}
          axisLine={false}
          tickLine={false}
          width={44}
          tickFormatter={(v) => compact(v)}
        />
        {/* La base est transparente : c'est elle qui fait "flotter" chaque
            barre au niveau atteint par la précédente. */}
        <Bar dataKey="base" stackId="cascade" fill="transparent" isAnimationActive={false} />
        <Bar dataKey="hauteur" stackId="cascade" radius={[3, 3, 0, 0]} isAnimationActive={false}>
          {barres.map((b) => (
            <Cell key={b.cle} fill={couleurs[b.type]} />
          ))}
        </Bar>
        <Tooltip content={<Infobulle />} cursor={{ fill: "rgba(148,163,184,0.08)" }} />
      </BarChart>
    </ResponsiveContainer>
  );
}
