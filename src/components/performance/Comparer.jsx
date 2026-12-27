import { useMemo, useState } from "react";
import { Info, Scale } from "lucide-react";
import {
  ResponsiveContainer, Tooltip, LineChart, Line, ComposedChart, Area, XAxis, YAxis, CartesianGrid, ReferenceLine,
} from "recharts";
import { Card, CardLabel, EmptyState, CARD_THEMES } from "../ui";
import MemeArgentEtf from "../MemeArgentEtf";
import RendementsMensuels from "../RendementsMensuels";
import { filterHistoryByRange, formatDateShort, nombre, pct, rebaseTo100, seriesIndisponibles } from "../../lib/finance";
import { datesProposees, sansColonnes } from "../../lib/axeDeDates";
import { BENCHMARKS, CLES_INDICE } from "../../lib/benchmarks";
import { tonSigne } from "./ChiffresCles";
import ChoixPeriode, { phrasePeriode } from "./ChoixPeriode";
import Explication from "./Explication";

const MOI = "#fbbf24";
const GRADUATIONS = { fill: "rgb(var(--c-slate-500))", fontSize: 11 };

function Bulle({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const triees = [...payload].sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
  return (
    <div className="rounded-lg border border-slate-700 bg-slate-950/95 px-3 py-2 text-xs shadow-2xl backdrop-blur-sm space-y-1">
      <div className="text-slate-400 font-medium">{formatDateShort(label)}</div>
      {triees.map((p) => (
        <div key={p.dataKey} className="flex items-center justify-between gap-4 font-data tabular-nums">
          <span className="flex items-center gap-1.5 text-slate-400">
            <span className="w-2 h-2 rounded-full" style={{ background: p.color }} /> {p.name}
          </span>
          <span className={tonSigne(p.value - 100)}>{pct(p.value - 100)}</span>
        </div>
      ))}
    </div>
  );
}

/** Dernière valeur connue d'une série en base 100, en variation. */
const variation = (serie, cle) => {
  for (let i = serie.length - 1; i >= 0; i--) if (serie[i][cle] != null) return serie[i][cle] - 100;
  return null;
};

export function Courbes({ donnees, indices }) {
  const dates = useMemo(() => datesProposees(donnees.map((d) => d.date)), [donnees]);
  return (
    <LineChart data={donnees} margin={{ left: 0, right: 8, top: 14, bottom: 4 }}>
      <CartesianGrid stroke="rgb(var(--c-slate-800))" vertical={false} verticalCoordinatesGenerator={sansColonnes} />
      <XAxis dataKey="date" ticks={dates} tickFormatter={formatDateShort} tick={GRADUATIONS} axisLine={false} tickLine={false} minTickGap={60} tickMargin={10} />
      <YAxis
        tick={GRADUATIONS} axisLine={false} tickLine={false} width={56} tickMargin={6} tickCount={5}
        tickFormatter={(v) => `${v > 100 ? "+" : ""}${Math.round(v - 100)} %`}
        domain={["auto", "auto"]}
      />
      <Tooltip content={<Bulle />} cursor={{ stroke: MOI, strokeWidth: 1, strokeDasharray: "3 4" }} />
      <ReferenceLine y={100} stroke="#475569" strokeDasharray="4 4" />
      {indices.map((b) => (
        <Line
          key={b.symbol} type="monotone" dataKey={b.cle} name={b.name} stroke={b.color} strokeWidth={1.5} strokeOpacity={0.85} dot={false}
          activeDot={{ r: 3.5, stroke: "#020617", strokeWidth: 2 }} animationDuration={450}
        />
      ))}
      {/* Tracé en dernier pour rester au-dessus des indices. */}
      <Line
        type="monotone" dataKey="valeur" name="Mon portefeuille" stroke={MOI} strokeWidth={2.75} dot={false}
        activeDot={{ r: 4.5, fill: MOI, stroke: "#020617", strokeWidth: 2 }} animationDuration={450}
      />
    </LineChart>
  );
}

export function Ecart({ donnees }) {
  const dates = useMemo(() => datesProposees(donnees.map((d) => d.date)), [donnees]);
  // Une seule aire, dont le dégradé bascule du vert au rouge exactement à la
  // hauteur du zéro.
  const valeurs = donnees.map((d) => d.ecart);
  const [haut, bas] = [Math.max(...valeurs, 0), Math.min(...valeurs, 0)];
  const zero = haut <= 0 ? 0 : bas >= 0 ? 1 : haut / (haut - bas);
  return (
    <ComposedChart data={donnees} margin={{ left: 0, right: 8, top: 14, bottom: 4 }}>
      <defs>
        <linearGradient id="spreadFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset={0} stopColor="#34d399" stopOpacity={0.5} />
          <stop offset={zero} stopColor="#34d399" stopOpacity={0.04} />
          <stop offset={zero} stopColor="#fb7185" stopOpacity={0.04} />
          <stop offset={1} stopColor="#fb7185" stopOpacity={0.5} />
        </linearGradient>
        <linearGradient id="spreadStroke" x1="0" y1="0" x2="0" y2="1">
          <stop offset={zero} stopColor="#34d399" />
          <stop offset={zero} stopColor="#fb7185" />
        </linearGradient>
      </defs>
      <CartesianGrid stroke="rgb(var(--c-slate-800))" vertical={false} verticalCoordinatesGenerator={sansColonnes} />
      <XAxis dataKey="date" ticks={dates} tickFormatter={formatDateShort} tick={GRADUATIONS} axisLine={false} tickLine={false} minTickGap={60} tickMargin={10} />
      <YAxis tick={GRADUATIONS} axisLine={false} tickLine={false} width={52} tickMargin={6} tickCount={5} tickFormatter={(v) => `${v > 0 ? "+" : ""}${v.toFixed(0)}`} />
      <Tooltip
        formatter={(v) => [`${v >= 0 ? "+" : ""}${nombre(v, 1)} pts`, "Écart"]}
        labelFormatter={formatDateShort}
        cursor={{ stroke: "#a78bfa", strokeWidth: 1, strokeDasharray: "3 4" }}
        contentStyle={{ background: "rgba(2,6,23,0.95)", border: "1px solid #334155", borderRadius: 8, fontSize: 12 }}
      />
      <ReferenceLine y={0} stroke="#475569" strokeDasharray="4 4" />
      <Area
        type="monotone" dataKey="ecart" name="Écart" stroke="url(#spreadStroke)" strokeWidth={2} fill="url(#spreadFill)" dot={false}
        activeDot={{ r: 4, stroke: "#020617", strokeWidth: 2 }} animationDuration={450}
      />
    </ComposedChart>
  );
}

function FaceAuxIndices({ history, historyPerf, assez, periode, setPeriode, choisis, setChoisis }) {
  const [vue, setVue] = useState("courbes");
  const releves = useMemo(() => filterHistoryByRange(history, periode), [history, periode]);
  const relevesPerf = useMemo(() => filterHistoryByRange(historyPerf, periode), [historyPerf, periode]);

  // Indices sélectionnés dont l'historique ne contient AUCUNE valeur sur la
  // période : retirés du tracé et annoncés. Sans ce tri, un seul indice vide
  // faisait renvoyer un tableau vide à `rebaseTo100` — donc effaçait aussi la
  // courbe du portefeuille.
  const vides = useMemo(() => seriesIndisponibles(releves, choisis.map((s) => CLES_INDICE[s])), [releves, choisis]);
  const affiches = useMemo(
    () => choisis.map((s) => BENCHMARKS.find((b) => b.symbol === s)).filter((b) => b && !vides.includes(b.cle)),
    [choisis, vides]
  );
  const base100 = useMemo(() => rebaseTo100(relevesPerf, ["valeur", ...affiches.map((b) => b.cle)]), [relevesPerf, affiches]);

  const repere = affiches[0];
  const ecarts = useMemo(
    () =>
      repere
        ? base100.filter((d) => d.valeur != null && d[repere.cle] != null).map((d) => ({ date: d.date, ecart: d.valeur - d[repere.cle] }))
        : [],
    [base100, repere]
  );
  const ecart = ecarts.length > 1 ? ecarts[ecarts.length - 1].ecart : null;
  const moi = variation(base100, "valeur");
  const enEcart = vue === "ecart" && ecart != null;
  const basculer = (symbole) => setChoisis((avant) => (avant.includes(symbole) ? avant.filter((s) => s !== symbole) : [...avant, symbole]));
  const annee = history[history.length - 1]?.date.slice(0, 4);
  const pastille = "btn-flash flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-micro font-medium";

  return (
    <Card accent={CARD_THEMES.violet}>
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <CardLabel icon={Scale}>Face aux indices</CardLabel>
          {assez && ecart != null && (
            <p className="flex items-baseline gap-x-2 flex-wrap">
              <span className={`font-display text-2xl ${tonSigne(ecart)}`}>{ecart >= 0 ? "+" : "−"}{nombre(Math.abs(ecart), 1)} pts</span>
              <span className="text-xs text-slate-400">
                {ecart >= 0 ? "d'avance sur" : "de retard sur"} {repere.name === "Or" ? "l'or" : `le ${repere.name}`}{" "}
                {phrasePeriode(periode, annee)}, indices sans leurs dividendes
              </span>
            </p>
          )}
        </div>
        {assez && ecart != null && (
          <div role="group" aria-label="Vue de la comparaison" className="flex gap-0.5 rounded-lg border border-slate-800 bg-slate-950/60 p-0.5">
            {[["courbes", "Courbes"], ["ecart", "Écart"]].map(([id, libelle]) => (
              <button
                key={id} type="button" aria-pressed={vue === id} onClick={() => setVue(id)}
                className={`btn-flash rounded-md px-2.5 py-1 text-micro font-medium ${vue === id ? "bg-violet-500/20 text-violet-200" : "text-slate-400 hover:text-slate-200"}`}
              >
                {libelle}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="mt-3"><ChoixPeriode periode={periode} setPeriode={setPeriode} annee={annee} /></div>

      {!assez ? (
        <div className="mt-3"><EmptyState picto="graphique">Comparaison disponible après plusieurs jours de suivi.</EmptyState></div>
      ) : (
        <div className="h-56 sm:h-80 mt-3">
          <ResponsiveContainer width="100%" height="100%">
            {enEcart ? Ecart({ donnees: ecarts }) : Courbes({ donnees: base100, indices: affiches })}
          </ResponsiveContainer>
        </div>
      )}

      {/* La légende EST le choix des indices, avec la performance de chacun. */}
      <div className="flex flex-wrap gap-1.5 mt-3">
        <span className={`${pastille} text-slate-100`} style={{ borderColor: MOI, background: `${MOI}22` }}>
          <span className="w-2 h-2 rounded-full" style={{ background: MOI }} /> Mon portefeuille
          {moi != null && <span className="font-data tabular-nums">{pct(moi)}</span>}
        </span>
        <div role="group" aria-label="Indices comparés" className="contents">
          {BENCHMARKS.map((b) => {
            const actif = choisis.includes(b.symbol);
            const v = actif && affiches.includes(b) ? variation(base100, b.cle) : null;
            return (
              <button
                key={b.symbol} type="button" onClick={() => basculer(b.symbol)} aria-pressed={actif}
                className={`${pastille} ${actif ? "text-slate-100" : "border-slate-800 text-slate-400 hover:text-slate-200"}`}
                style={actif ? { borderColor: b.color, background: `${b.color}22` } : undefined}
              >
                <span className="w-2 h-2 rounded-full" style={{ background: b.color, opacity: actif ? 1 : 0.4 }} /> {b.name}
                {v != null && <span className="font-data tabular-nums">{pct(v)}</span>}
              </button>
            );
          })}
        </div>
      </div>

      {vides.length > 0 && (
        <p className="text-micro text-amber-300/80 mt-3 flex items-start gap-1.5">
          <Info size={11} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>
            Pas encore de données pour {vides.map((cle) => BENCHMARKS.find((b) => b.cle === cle)?.name || cle).join(", ")} sur cette
            période : ces indices se remplissent à partir du prochain relevé quotidien.
          </span>
        </p>
      )}
      <Explication>
        <p>
          Toutes les courbes partent de zéro au premier jour de la période. Tes versements et retraits sont neutralisés.
          L&apos;écart se mesure face au premier indice choisi.
        </p>
        <p>
          Ton portefeuille compte ses dividendes, les indices affichés ne comptent pas les leurs. Ceux cotés en dollars sont lus en
          devise locale, sans effet de change. Pour une comparaison à armes égales, regarde la carte suivante.
        </p>
      </Explication>
    </Card>
  );
}

/** « Est-ce que je fais mieux que le marché ? » */
export default function Comparer(props) {
  return (
    <>
      <FaceAuxIndices {...props} />
      {/* Sur l'historique complet, pas sur la période choisie plus haut. */}
      <MemeArgentEtf history={props.history} />
      <RendementsMensuels history={props.history} />
    </>
  );
}
