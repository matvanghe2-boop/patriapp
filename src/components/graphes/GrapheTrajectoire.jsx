import { ResponsiveContainer, ComposedChart, Area, Line, XAxis, YAxis, Tooltip, ReferenceLine } from "recharts";

/** La courbe de TrajectoireObjectif. À part, pour que recharts ne retarde pas l'ouverture. */
export default function GrapheTrajectoire({ donnees, cible, infobulle }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart data={donnees} margin={{ top: 4, right: 4, bottom: 0, left: 4 }}>
        <defs>
          <linearGradient id="zoneAvance" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#34d399" stopOpacity={0.28} />
            <stop offset="100%" stopColor="#34d399" stopOpacity={0.02} />
          </linearGradient>
          <linearGradient id="zoneRetard" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fb7185" stopOpacity={0.28} />
            <stop offset="100%" stopColor="#fb7185" stopOpacity={0.02} />
          </linearGradient>
        </defs>

        <XAxis dataKey="date" hide />
        <YAxis hide domain={["dataMin", (max) => Math.max(max, cible) * 1.04]} />

        {/* La cible elle-même, horizontale : le but ne bouge pas. */}
        <ReferenceLine
          y={cible}
          stroke="#fbbf24"
          strokeDasharray="2 4"
          strokeWidth={1}
          ifOverflow="extendDomain"
        />

        <Area
          type="monotone"
          dataKey="avance"
          stroke="none"
          fill="url(#zoneAvance)"
          connectNulls={false}
          isAnimationActive={false}
        />
        <Area
          type="monotone"
          dataKey="retard"
          stroke="none"
          fill="url(#zoneRetard)"
          connectNulls={false}
          isAnimationActive={false}
        />

        {/* Ligne cible « fantôme » : discrète, en pointillés, elle sert de
            repère sans prétendre être une donnée observée. */}
        <Line
          type="monotone"
          dataKey="attendu"
          stroke="#64748b"
          strokeWidth={1.2}
          strokeDasharray="3 3"
          dot={false}
          isAnimationActive={false}
        />
        <Line
          type="monotone"
          dataKey="reel"
          stroke="#e2e8f0"
          strokeWidth={1.8}
          dot={false}
          connectNulls={false}
          isAnimationActive={false}
        />

        <Tooltip content={infobulle} cursor={{ stroke: "#475569", strokeDasharray: "3 3" }} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
