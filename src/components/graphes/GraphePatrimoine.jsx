import { memo, useMemo } from "react";
import { ResponsiveContainer, Tooltip, ComposedChart, Area, Line, XAxis, YAxis, CartesianGrid, ReferenceLine, ReferenceDot } from "recharts";
import { compact } from "../../lib/finance";
import { datesProposees, sansColonnes } from "../../lib/axeDeDates";
import { COULEURS_POCHES } from "../../lib/patrimoineParPoche";
import { PointFinal, ChartTooltip, PastilleOperations, RepereAnnotation } from "../CourbePatrimoineOutils";
import PastillesSurCourbe from "./PastillesSurCourbe";

const cleDuMarqueur = (m) => m.point.cle;

/** La grande courbe du Dashboard. À part, pour que recharts ne retarde pas
    l'ouverture, et mémoïsée : ouvrir « Annoter » ne la retrace pas. */
export default memo(function GraphePatrimoine({
  donneesCourbe, chartData, libelleParCle, cleAujourdhui, jalonsObjectifs, enPoches, decoupage, pointRecord,
  marqueurs, marqueursParCle, groupesAnnotations, annotationsParCle,
}) {
  // Le dernier point mesuré, cherché une fois : la recherche se refaisait à chaque point.
  const dernier = chartData.findLastIndex((d) => d.value != null);
  const clesDAxe = useMemo(() => datesProposees(donneesCourbe.map((d) => d.cle)), [donneesCourbe]);
  return (
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart data={donneesCourbe} margin={{ left: -10, right: 5, top: 5 }}>
        <defs>
          <linearGradient id="netWorthFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity={0.35} />
            <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="projFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity={0.12} />
            <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="rgb(var(--c-slate-800))" vertical={false} verticalCoordinatesGenerator={sansColonnes} />
        <XAxis
          dataKey="cle" ticks={clesDAxe} tickFormatter={(c) => libelleParCle[c] ?? ""}
          tick={{ fill: "rgb(var(--c-slate-500))", fontSize: 10 }} axisLine={false} tickLine={false} interval="preserveStartEnd"
        />
        <YAxis tickFormatter={compact} tick={{ fill: "rgb(var(--c-slate-500))", fontSize: 10 }} axisLine={false} tickLine={false} width={46} />
        <Tooltip content={<ChartTooltip marqueursParCle={marqueursParCle} annotationsParCle={annotationsParCle} />} />
        {/* Vertical reference line at "Aujourd'hui" */}
        {cleAujourdhui && (
          <ReferenceLine x={cleAujourdhui} stroke="#475569" strokeDasharray="3 3" label={{ value: "Auj.", fill: "#475569", fontSize: 10 }} />
        )}
        {/*
          JALONS. La courbe montrait une trajectoire sans destination :
          on voyait monter, sans savoir vers quoi. Chaque objectif daté
          pose désormais son trait, et l'écart au trait se lit
          directement — c'est la question que l'écran Objectifs répond
          en chiffres, ici en un coup d'œil.
        */}
        {jalonsObjectifs.map((j) => (
          <ReferenceLine
            key={j.id}
            y={j.cible}
            stroke={j.atteint ? "#34d399" : "#fbbf24"}
            strokeDasharray="4 4"
            strokeOpacity={0.55}
            label={{ value: j.libelle, fill: j.atteint ? "#34d399" : "#fbbf24", fontSize: 9, position: "insideTopLeft" }}
          />
        ))}
        {/* Par poche : aires EMPILÉES, dont le sommet est le total. */}
        {enPoches &&
          [
            ["poche_bourse", "Bourse", COULEURS_POCHES.bourse],
            ...decoupage.poches.map((p) => [p.cle, p.libelle, p.couleur]),
            ["poche_autres", "Autres", COULEURS_POCHES.autres],
          ].map(([cle, nom, couleur]) => (
            <Area
              key={cle}
              type="monotone"
              dataKey={cle}
              name={nom}
              stackId="poches"
              stroke={couleur}
              fill={couleur}
              fillOpacity={0.35}
              strokeWidth={1}
              isAnimationActive={false}
              connectNulls={false}
            />
          ))}
        {/* Historical area */}
        {!enPoches && <Area
          type="monotone"
          dataKey="value"
          name="Patrimoine net"
          stroke="#10b981"
          strokeWidth={2}
          fill="url(#netWorthFill)"
          connectNulls={false}
          // Un seul point dessiné, le dernier : il dit « c'est ici
          // qu'on en est ». Sans lui, l'œil doit chercher où la partie
          // mesurée s'arrête et où la projection commence.
          dot={({ cx, cy, index }) => (index === dernier ? <PointFinal key="final" cx={cx} cy={cy} /> : null)}
          activeDot={{ r: 4 }}
        />}
        {/* Projection dashed line */}
        <Line
          type="monotone"
          dataKey="projection"
          name="Projection"
          stroke="#10b981"
          strokeWidth={1.5}
          strokeDasharray="5 4"
          dot={false}
          strokeOpacity={0.55}
          connectNulls={true}
        />
        {/* Le plus haut de la période affichée : un repère, pas une
            fanfare. Il n'apparaît qu'avec assez de relevés pour qu'un
            « record » veuille dire quelque chose. */}
        {pointRecord && (
          <ReferenceDot
            x={pointRecord.cle}
            y={pointRecord.value}
            r={4}
            fill="#fbbf24"
            stroke="rgb(var(--c-slate-950))"
            strokeWidth={1.5}
            isFront
            label={{ value: "Record", position: "top", fill: "#fbbf24", fontSize: 9 }}
          />
        )}
        <PastillesSurCourbe marqueurs={marqueurs} abscisse={cleDuMarqueur} Forme={PastilleOperations} />
        {groupesAnnotations.map((g) => (
          <ReferenceDot
            key={`note-${g.point.cle}`}
            x={g.point.cle}
            y={g.valeur}
            isFront
            shape={<RepereAnnotation groupe={g} />}
          />
        ))}
      </ComposedChart>
    </ResponsiveContainer>
  );
});
