import { useId, useMemo, useState } from "react";
import {
  ResponsiveContainer, Tooltip, Line, ComposedChart, Area, XAxis, YAxis, CartesianGrid, ReferenceArea,
} from "recharts";
import { eur, eurSigne, pct, pctPlain, compact, computeDrawdownSeries, formatDateShort } from "../../lib/finance";
import { NATURES_MARQUEUR, periodesDeBaisse } from "../../lib/marqueursCourbe";
import { datesProposees, sansColonnes } from "../../lib/axeDeDates";
import { serieRelief } from "../../lib/volume";
import PastillesSurCourbe from "../graphes/PastillesSurCourbe";
import Volume from "../volume/Volume";
import { volumePossible } from "../volume/support";

// Achat en vert, vente en rouge, dividende en bleu. Couleurs lues dans
// `src/lib/marqueursCourbe.js`, que partage la courbe du patrimoine net
// (Dashboard) : deux copies finiraient par diverger.
const NATURES = { ACHAT: "Achat", VENTE: "Vente", DIVIDENDE: "Dividende" };
const ORDRE = Object.keys(NATURES);
const couleur = (nature) => NATURES_MARQUEUR[nature].couleur;

const decrire = (nature, op) => {
  if (nature === "DIVIDENDE") {
    const montant = op.amount ?? op.montantNet;
    return `${NATURES[nature]} ${op.asset || ""}${montant != null ? ` — ${eur(montant, 2)}` : ""}`.trim();
  }
  return `${NATURES[nature]} ${op.asset || ""}${op.quantity ? ` ×${op.quantity}` : ""}`.trim();
};

/**
 * Repli à partir duquel la courbe est grisée, en %. À 0,3 %, le moindre jour
 * rouge laissait une rayure : on ne voyait plus les vraies baisses.
 */
const BAISSE_VISIBLE = 3;

/**
 * Pastille posée sur la courbe de valeur. Quand plusieurs natures d'opérations
 * tombent le même jour, elles sont empilées verticalement pour rester toutes
 * lisibles plutôt que de se recouvrir.
 */
function Pastille({ cx, cy, marqueur }) {
  if (cx == null || cy == null || !marqueur) return null;
  return (
    <g>
      {marqueur.natures.map(({ nature, ops }, i) => (
        <g key={nature}>
          <circle cx={cx} cy={cy - i * 11} r={6} fill={couleur(nature)} fillOpacity={0.22} />
          <circle cx={cx} cy={cy - i * 11} r={3.4} fill={couleur(nature)} stroke="#020617" strokeWidth={1.4} />
          {/* Sans montant ni quantité : un `<title>` ne se floute pas en mode discret. La bulle les donne. */}
          <title>{`${formatDateShort(marqueur.date)} — ${NATURES[nature]} ${ops.map((o) => o.asset).filter(Boolean).join(", ")}`}</title>
        </g>
      ))}
    </g>
  );
}

const jourDuMarqueur = (m) => m.date;

function Bulle({ active, payload, label, baisseParDate, marqueurParDate }) {
  if (!active || !payload?.length) return null;
  const valeur = payload.find((p) => p.dataKey === "valeur")?.value;
  const capital = payload.find((p) => p.dataKey === "capital")?.value;
  const baisse = baisseParDate[label];
  const marqueur = marqueurParDate[label];
  return (
    <div className="rounded-lg border border-slate-700 bg-slate-950/95 px-3 py-2 text-xs shadow-2xl backdrop-blur-sm space-y-1">
      <div className="text-slate-400 font-medium">{formatDateShort(label)}</div>
      {[["Valeur", valeur, "bg-violet-400", "text-violet-200"], ["Investi", capital, "bg-slate-500", "text-slate-300"]].map(
        ([nom, v, pastille, ton]) =>
          v != null && (
            <div key={nom} className="flex items-center justify-between gap-4 font-data tabular-nums">
              <span className="flex items-center gap-1.5 text-slate-400">
                <span className={`w-2 h-2 rounded-full ${pastille}`} /> {nom}
              </span>
              <span className={`${ton} ghost-blur`}>{eur(v)}</span>
            </div>
          )
      )}
      {valeur != null && capital > 0 && (
        <div className={`font-data tabular-nums text-right ${valeur >= capital ? "text-emerald-400" : "text-rose-400"}`}>
          {pct(((valeur - capital) / capital) * 100)}
        </div>
      )}
      {baisse != null && baisse < -0.05 && (
        <div className="text-rose-400/90 font-data tabular-nums">Sous le plus haut : {pctPlain(baisse, 1)}</div>
      )}
      {marqueur && (
        <div className="pt-1.5 mt-1 border-t border-slate-800 space-y-0.5">
          {marqueur.natures.flatMap(({ nature, ops }) =>
            ops.map((op, i) => (
              <div key={`${nature}-${i}`} className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full shrink-0" style={{ background: couleur(nature) }} />
                <span className="text-slate-300 ghost-blur">{decrire(nature, op)}</span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

const Legende = ({ couleur: c, children, trait = false }) => (
  <span className="flex items-center gap-1.5 text-micro text-slate-400">
    <span className={trait ? "w-3 h-1 rounded-sm" : "w-2 h-2 rounded-full"} style={{ background: c }} />
    {children}
  </span>
);

const jourCourt = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "2-digit" });

/** Quatre dates au pied de la montagne, sans toucher les bords. */
const REPERES = [0.12, 0.37, 0.62, 0.87];

/**
 * La même période, en montagne : la crête est la valeur, la roche l'argent
 * versé, et le filon d'or entre les deux ce qu'il a gagné. Le curseur lit un jour.
 */
function Relief({ relief, secours }) {
  const id = useId();
  const dernier = relief.points.length - 1;
  const [choisi, setChoisi] = useState(dernier);
  const point = relief.points[Math.min(choisi, dernier)];
  const gagne = point.valeur - point.capital;
  const donnees = useMemo(
    () => ({
      relief,
      record: { texte: "Record", valeur: eur(relief.record.valeur) },
      reperes: REPERES.map((u) => ({ u, texte: jourCourt(relief.points[Math.round(u * dernier)].date) })),
    }),
    [relief, dernier]
  );
  return (
    <Volume
      scene="montagne"
      className="mt-3"
      donnees={{ ...donnees, curseur: { u: point.u, texte: jourCourt(point.date), valeur: eur(point.valeur) } }}
      libelle={`Montagne : la crête suit la valeur du portefeuille, le filon d'or montre ce qu'il a gagné. Record le ${jourCourt(relief.record.date)}.`}
      secours={secours}
    >
      <div className="mt-3">
        <p className="sr-only">
          Record de <span className="ghost-blur">{eur(relief.record.valeur)}</span> le {jourCourt(relief.record.date)}
        </p>
        <label htmlFor={id} className="sr-only">Date lue sur la montagne</label>
        <input
          id={id} type="range" min={0} max={dernier} step={1} value={Math.min(choisi, dernier)}
          onChange={(e) => setChoisi(Number(e.target.value))} aria-valuetext={jourCourt(point.date)} className="w-full"
        />
        <div className="flex items-center justify-between gap-x-4 gap-y-1 flex-wrap mt-1 text-xs text-slate-400">
          <span>{jourCourt(point.date)}</span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm" style={{ background: "#7c6be0" }} aria-hidden="true" />
            <span>Versé <span className="ghost-blur font-data tabular-nums text-slate-200">{eur(point.capital)}</span></span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm" style={{ background: gagne < 0 ? "#fb7185" : "#ffb938" }} aria-hidden="true" />
            <span>
              {gagne < 0 ? "Perdu" : "Gagné"}{" "}
              <span className={`ghost-blur font-data tabular-nums ${gagne < 0 ? "text-rose-400" : "text-emerald-400"}`}>{eurSigne(gagne, 0)}</span>
            </span>
          </span>
        </div>
      </div>
    </Volume>
  );
}

/** La courbe, ou la montagne : la même chose dite de deux façons. */
export default function CourbeValeur(props) {
  const { releves } = props;
  const relief = useMemo(() => (volumePossible() ? serieRelief(releves) : null), [releves]);
  const [vue, setVue] = useState("courbe");
  if (!relief) return <Courbe {...props} />;
  return (
    <>
      <div className="flex justify-end mt-3">
        <div role="group" aria-label="Affichage de la performance" className="inline-flex rounded-lg border border-slate-700 p-0.5">
          {[["courbe", "Courbe"], ["relief", "Relief"]].map(([v, libelle]) => (
            <button
              key={v}
              type="button"
              aria-pressed={vue === v}
              onClick={() => setVue(v)}
              className={`px-2.5 py-1 text-xs rounded-md transition-colors ${
                vue === v ? "bg-violet-500/15 text-violet-200" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {libelle}
            </button>
          ))}
        </div>
      </div>
      {vue === "relief" ? <Relief relief={relief} secours={<Courbe {...props} />} /> : <Courbe {...props} />}
    </>
  );
}

/** Valeur du portefeuille face à l'argent investi, avec les ordres posés dessus. */
function Courbe({ releves, relevesPerf, operations }) {
  // Les baisses se lisent sur l'indice de performance : sur la valeur brute, un
  // retrait passerait pour une chute.
  const baisses = useMemo(() => computeDrawdownSeries(relevesPerf), [relevesPerf]);
  const periodes = useMemo(() => periodesDeBaisse(baisses, BAISSE_VISIBLE), [baisses]);
  const baisseParDate = useMemo(() => Object.fromEntries(baisses.map((d) => [d.date, d.ddPct])), [baisses]);

  // Une opération ne tombe pas forcément un jour où un point de suivi existe
  // (week-end, jour sans relevé) : on la rattache alors au dernier point connu
  // avant elle, sinon la pastille ne s'afficherait tout simplement pas.
  const marqueurs = useMemo(() => {
    if (releves.length === 0) return [];
    const dates = releves.map((h) => h.date);
    const [premiere, derniere] = [dates[0], dates[dates.length - 1]];
    const valeurParDate = Object.fromEntries(releves.map((h) => [h.date, h.valeur]));
    const parDate = new Map();
    operations.forEach((op) => {
      if (!NATURES[op.type] || !op.date || op.date < premiere || op.date > derniere) return;
      let jour = premiere;
      for (const d of dates) {
        if (d <= op.date) jour = d;
        else break;
      }
      if (!parDate.has(jour)) parDate.set(jour, new Map());
      const natures = parDate.get(jour);
      if (!natures.has(op.type)) natures.set(op.type, []);
      natures.get(op.type).push(op);
    });
    return [...parDate.entries()].map(([date, natures]) => ({
      date,
      valeur: valeurParDate[date],
      natures: ORDRE.filter((n) => natures.has(n)).map((nature) => ({ nature, ops: natures.get(nature) })),
    }));
  }, [operations, releves]);
  const datesDAxe = useMemo(() => datesProposees(releves.map((r) => r.date)), [releves]);
  const marqueurParDate = useMemo(() => Object.fromEntries(marqueurs.map((m) => [m.date, m])), [marqueurs]);

  return (
    <>
      <div className="h-56 sm:h-80 mt-3">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={releves} margin={{ left: 0, right: 8, top: 14, bottom: 4 }}>
            <defs>
              <linearGradient id="bourseValeurFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#a78bfa" stopOpacity={0.35} />
                <stop offset="100%" stopColor="#a78bfa" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="rgb(var(--c-slate-800))" vertical={false} verticalCoordinatesGenerator={sansColonnes} />
            <XAxis
              dataKey="date" ticks={datesDAxe} tickFormatter={formatDateShort} tick={{ fill: "rgb(var(--c-slate-500))", fontSize: 11 }}
              axisLine={false} tickLine={false} minTickGap={60} tickMargin={10}
            />
            <YAxis
              tickFormatter={compact} tick={{ fill: "rgb(var(--c-slate-500))", fontSize: 11 }}
              axisLine={false} tickLine={false} width={58} tickMargin={6} tickCount={5}
              domain={["auto", "auto"]}
            />
            <Tooltip
              content={<Bulle baisseParDate={baisseParDate} marqueurParDate={marqueurParDate} />}
              cursor={{ stroke: "#a78bfa", strokeWidth: 1, strokeDasharray: "3 4" }}
            />
            {periodes.map((p) => (
              <ReferenceArea key={p.de} x1={p.de} x2={p.a} fill="rgb(var(--c-slate-500))" fillOpacity={0.1} strokeOpacity={0} />
            ))}
            <Area
              type="monotone" dataKey="valeur" name="Valeur" stroke="#a78bfa" strokeWidth={2.25} fill="url(#bourseValeurFill)" dot={false}
              activeDot={{ r: 4, fill: "#a78bfa", stroke: "#020617", strokeWidth: 2 }} animationDuration={450}
            />
            <Line
              type="monotone" dataKey="capital" name="Investi" stroke="#94a3b8" strokeWidth={1.75} strokeDasharray="5 4" dot={false}
              activeDot={{ r: 3.5, fill: "rgb(var(--c-slate-400))", stroke: "#020617", strokeWidth: 2 }} animationDuration={450}
            />
            <PastillesSurCourbe marqueurs={marqueurs} abscisse={jourDuMarqueur} Forme={Pastille} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div className="flex items-center gap-x-3 gap-y-1 mt-2 flex-wrap">
        <Legende couleur="#a78bfa" trait>Valeur</Legende>
        <Legende couleur="#94a3b8" trait>Investi</Legende>
        {ORDRE.map((n) => <Legende key={n} couleur={couleur(n)}>{NATURES[n]}</Legende>)}
        <Legende couleur="rgba(100,116,139,0.35)" trait>Baisse de plus de {BAISSE_VISIBLE} %</Legende>
      </div>
    </>
  );
}
