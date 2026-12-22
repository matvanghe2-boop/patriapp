import { useMemo, useState } from "react";
import { ChevronDown, Gauge, Activity } from "lucide-react";
import { Card, CardLabel, EmptyState, CARD_THEMES } from "../ui";
import {
  computeAlphaBeta, computeBestWorst, computeMaxDrawdown, computeSharpeRatio, computeVolatility, formatDateShort,
  MARKET_BENCHMARKS, MIN_POINTS_FOR_STATS, nombre, pct, pctPlain,
} from "../../lib/finance";

/**
 * Trait blanc au milieu = le marché. Toutes les mesures partagent ce repère :
 * on compare d'un coup d'œil des grandeurs qui n'ont pas la même unité.
 */
function Jauge({ position, bon }) {
  const p = Math.min(100, Math.max(2, position));
  const fond = bon == null ? "bg-violet-400" : bon ? "bg-emerald-400" : "bg-amber-300";
  return (
    <span aria-hidden="true" className="relative block h-2 rounded-full bg-slate-800">
      <span className={`absolute inset-y-0 left-0 rounded-full ${fond}`} style={{ width: `${p}%` }} />
      <span className="absolute -inset-y-1 left-1/2 w-0.5 -translate-x-1/2 rounded bg-slate-100" />
    </span>
  );
}

function Mesure({ nom, valeur, repere, verdict, position, bon, detail }) {
  const [ouverte, setOuverte] = useState(false);
  return (
    <li className="border-b border-slate-800/60 last:border-0">
      <button
        type="button"
        aria-expanded={ouverte}
        onClick={() => setOuverte((o) => !o)}
        className="btn-flash grid w-full grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 py-3 text-left hover:bg-slate-800/40 sm:grid-cols-[15rem_1fr_6rem]"
      >
        <span className="min-w-0">
          <span className="flex items-center gap-1.5 text-sm text-slate-200">
            {nom}
            <ChevronDown size={12} aria-hidden="true" className={`text-slate-500 transition-transform ${ouverte ? "rotate-180" : ""}`} />
          </span>
          <span className="block text-micro text-slate-400">{verdict}</span>
        </span>
        <span className="order-last col-span-2 sm:order-none sm:col-span-1">
          {position != null && <Jauge position={position} bon={bon} />}
        </span>
        <span className="text-right font-data tabular-nums">
          <span className="block text-sm font-semibold text-slate-100">{valeur}</span>
          {repere && <span className="block text-micro text-slate-400">marché {repere}</span>}
        </span>
      </button>
      {ouverte && <p className="pb-3 text-xs text-slate-400 max-w-prose">{detail}</p>}
    </li>
  );
}

/** Sous, au niveau, ou au-dessus du repère — à 15 % près, c'est pareil. */
const situer = (v, repere, [dessous, pareil, dessus]) => (v < repere * 0.85 ? dessous : v > repere * 1.15 ? dessus : pareil);

function mesures(history, historyPerf) {
  const { volatility, maxDrawdown, sharpe: repereSharpe } = MARKET_BENCHMARKS;
  const vol = computeVolatility(history);
  const dd = computeMaxDrawdown(historyPerf);
  const baisse = dd ? Math.abs(dd.maxDrawdownPct) : null;
  const baisseMarche = Math.abs(maxDrawdown.market);
  const sharpe = computeSharpeRatio(history);
  const ab = computeAlphaBeta(history, "sp500");
  const attente = `Dès ${MIN_POINTS_FOR_STATS} relevés`;
  const absente = { valeur: "—", verdict: attente };

  return [
    {
      nom: "Agitation des cours",
      ...(vol == null ? absente : {
        valeur: pctPlain(vol), repere: pctPlain(volatility.market, 0), position: (vol / volatility.market) * 50, bon: vol <= volatility.market,
        verdict: situer(vol, volatility.market, ["Plus calme que le marché", "Comme le marché", "Plus agité que le marché"]),
      }),
      detail: `Volatilité annualisée : l'ampleur habituelle des mouvements sur un an. Marché actions ≈ ${volatility.market} %.`,
    },
    {
      nom: "Pire baisse",
      ...(baisse == null ? absente : {
        valeur: pctPlain(dd.maxDrawdownPct), repere: pctPlain(maxDrawdown.market, 0), position: (baisse / baisseMarche) * 50, bon: baisse <= baisseMarche,
        verdict: situer(baisse, baisseMarche, ["Moins forte qu'une correction habituelle", "Comme une correction habituelle", "Plus forte qu'une correction habituelle"]),
      }),
      detail: `Max drawdown : la plus forte chute entre un plus haut et le creux qui a suivi. Correction moyenne du marché ≈ ${pctPlain(maxDrawdown.market, 0)}.${
        dd?.recoveryDays != null ? ` La tienne a été récupérée en ${dd.recoveryDays} jours.` : dd?.stillInDrawdown ? " La tienne n'est pas encore récupérée." : ""
      }`,
    },
    {
      nom: "Gain pour le risque pris",
      ...(sharpe == null ? absente : {
        valeur: nombre(sharpe, 2), repere: nombre(repereSharpe.market), position: (sharpe / repereSharpe.market) * 50, bon: sharpe >= repereSharpe.market,
        verdict: sharpe >= repereSharpe.good ? "Bien payé" : sharpe >= repereSharpe.market ? "Au moins autant que le marché" : "Moins payé que le marché",
      }),
      detail: `Ratio de Sharpe : le rendement au-dessus d'un placement sans risque, divisé par l'agitation. Bon à partir de ${repereSharpe.good}, marché ≈ ${nombre(repereSharpe.market)}.`,
    },
    {
      nom: "Réaction au marché",
      ...(!ab ? absente : {
        valeur: nombre(ab.beta, 2), repere: "1", position: ab.beta * 50, bon: null,
        verdict: situer(ab.beta, 1, ["Bouge moins que le S&P 500", "Bouge comme le S&P 500", "Bouge plus que le S&P 500"]),
      }),
      detail: "Bêta face au S&P 500 : à 1, ton portefeuille bouge comme lui ; à 0,5, moitié moins ; à 1,5, moitié plus.",
    },
    {
      nom: "Gain dû à tes choix",
      ...(!ab ? absente : {
        valeur: pct(ab.alphaAnnualizedPct), repere: pctPlain(0, 0), position: 50 + ab.alphaAnnualizedPct * 2.5, bon: ab.alphaAnnualizedPct >= 0,
        verdict: ab.alphaAnnualizedPct >= 0 ? "Mieux que ce que le marché explique" : "Moins que ce que le marché explique",
      }),
      detail: "Alpha annualisé face au S&P 500 : ce que tu gagnes par an en plus, ou en moins, de ce que ta réaction au marché laissait attendre.",
    },
  ];
}

const nomDuMois = (mois) =>
  new Date(`${mois}-15T12:00:00Z`).toLocaleDateString("fr-FR", { month: "long", year: "numeric" });

/** Le pire à gauche, le meilleur à droite, à la même échelle. */
function Moment({ nom, pire, meilleur }) {
  const max = Math.max(Math.abs(pire.r), Math.abs(meilleur.r)) || 1;
  const cote = (m, gauche) => (
    <div className={`min-w-0 ${gauche ? "text-right" : ""}`}>
      <div className={`font-data tabular-nums text-sm font-semibold ${m.r >= 0 ? "text-emerald-400" : "text-rose-400"}`}>{pct(m.r)}</div>
      <div className="text-micro text-slate-400 truncate">{m.quand}</div>
      <div className={`mt-1.5 flex h-2 ${gauche ? "justify-end" : ""}`} aria-hidden="true">
        <div
          className={`${gauche ? "rounded-l-full" : "rounded-r-full"} ${m.r >= 0 ? "bg-emerald-400" : "bg-rose-400"}`}
          style={{ width: `${(Math.abs(m.r) / max) * 100}%` }}
        />
      </div>
    </div>
  );
  return (
    <div>
      <div className="text-xs text-slate-300 text-center mb-1">{nom}</div>
      <div className="grid grid-cols-2 gap-x-px [&>*:first-child]:pr-2 [&>*:last-child]:pl-2">
        {cote(pire, true)}
        {cote(meilleur, false)}
      </div>
    </div>
  );
}

/** « Qu'est-ce que je risque ? » */
export default function Risque({ history, historyPerf, assez }) {
  const liste = useMemo(() => (assez ? mesures(history, historyPerf) : []), [assez, history, historyPerf]);
  const extremes = useMemo(() => (assez ? computeBestWorst(history) : null), [assez, history]);

  if (!assez) {
    return (
      <Card accent={CARD_THEMES.violet}>
        <CardLabel icon={Gauge}>Ton risque face au marché</CardLabel>
        <EmptyState picto="graphique">Ces mesures se calculent sur ton suivi : reviens après quelques jours.</EmptyState>
      </Card>
    );
  }

  return (
    <>
      <Card accent={CARD_THEMES.violet}>
        <CardLabel icon={Gauge}>Ton risque face au marché</CardLabel>
        <p className="flex items-center gap-2 text-micro text-slate-400">
          <span aria-hidden="true" className="h-3 w-0.5 rounded bg-slate-100" /> Le trait : le marché. Vert : mieux que lui, jaune : moins bien.
        </p>
        <ul className="mt-1">{liste.map((m) => <Mesure key={m.nom} {...m} />)}</ul>
      </Card>

      {extremes && (
        <Card accent={CARD_THEMES.violet}>
          <CardLabel icon={Activity}>Meilleurs et pires moments</CardLabel>
          <div className="grid gap-5 sm:grid-cols-2 sm:gap-8 mt-1">
            <Moment
              nom="En un jour"
              pire={{ r: extremes.worstDay.r, quand: formatDateShort(extremes.worstDay.date) }}
              meilleur={{ r: extremes.bestDay.r, quand: formatDateShort(extremes.bestDay.date) }}
            />
            {extremes.bestMonth && extremes.worstMonth && (
              <Moment
                nom="En un mois"
                pire={{ r: extremes.worstMonth.r, quand: nomDuMois(extremes.worstMonth.month) }}
                meilleur={{ r: extremes.bestMonth.r, quand: nomDuMois(extremes.bestMonth.month) }}
              />
            )}
          </div>
        </Card>
      )}
    </>
  );
}
