import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from "recharts";
import { eur, compact } from "../../lib/finance";

function Infobulle({ active, payload }) {
  if (!active || !payload?.length) return null;
  const m = payload[0]?.payload;
  if (!m) return null;
  return (
    <div className="rounded-lg border border-slate-700 bg-slate-950/95 px-2.5 py-2 text-micro shadow-xl min-w-[9rem]">
      <div className="text-slate-300 capitalize">{m.libelleLong}</div>
      {m.details.map((d) => (
        <div key={d.ticker} className="flex justify-between gap-3 text-slate-400">
          <span>{d.ticker}</span>
          <span className="font-data tabular-nums ghost-blur">{eur(d.montant, 2)}</span>
        </div>
      ))}
      {m.interets > 0 && (
        <div className="flex justify-between gap-3 text-slate-400">
          <span>Intérêts des livrets</span>
          <span className="font-data tabular-nums ghost-blur">{eur(m.interets, 2)}</span>
        </div>
      )}
      <div className="flex justify-between gap-3 text-slate-100 border-t border-slate-800 mt-1 pt-1">
        <span>Total</span>
        <span className="font-data tabular-nums ghost-blur">{eur(m.dividendes + m.interets, 2)}</span>
      </div>
    </div>
  );
}

/** Les barres de CalendrierRevenus. À part, pour que recharts ne retarde pas l'ouverture. */
export default function GrapheRevenus({ donnees }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={donnees} margin={{ top: 6, right: 4, bottom: 0, left: 0 }}>
        <XAxis
          dataKey="libelle"
          tick={{ fill: "rgb(var(--c-slate-500))", fontSize: 10 }}
          axisLine={false}
          tickLine={false}
          interval={0}
        />
        <YAxis
          tick={{ fill: "rgb(var(--c-slate-500))", fontSize: 10 }}
          axisLine={false}
          tickLine={false}
          width={38}
          tickFormatter={(v) => compact(v)}
        />
        <Bar dataKey="dividendes" stackId="r" fill="#34d399" radius={[0, 0, 0, 0]} isAnimationActive={false} />
        <Bar dataKey="interets" stackId="r" fill="#818cf8" radius={[3, 3, 0, 0]} isAnimationActive={false} />
        <Tooltip content={<Infobulle />} cursor={{ fill: "rgba(148,163,184,0.08)" }} />
      </BarChart>
    </ResponsiveContainer>
  );
}
