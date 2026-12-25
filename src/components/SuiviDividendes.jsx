import { useState, useMemo } from "react";
import { Coins, Info } from "lucide-react";
import {
  ResponsiveContainer, ComposedChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell,
} from "recharts";
import { Card, CardLabel, EmptyState, CARD_THEMES } from "./ui";
import AssetLogo from "./AssetLogo";
import ChiffresCles from "./performance/ChiffresCles";
import { Depliant, VoirPlus } from "./performance/Explication";
import ChoixTaux from "./ChoixTaux";
import { REPERES_TAUX, TAUX_PAR_DEFAUT, tauxAuChoix } from "../lib/tauxProjection";
import { eur, pctPlain, compact, lireNombre, pct } from "../lib/finance";
import {
  totalAttendu, comparerAttenduPercu, rendementSurPrixDeRevient,
  percusParActif, serieAvecProjection, totalRetenueSource,
} from "../../shared/dividendes";

const ENCAISSE = "#34d399";
const EN_COURS = "#64748b";
const PROJETE = "#8b5cf6";
const VISIBLES = 5;

/** Encaissé cette année face à l'attendu, avec la date du jour comme repère. */
function Avancement({ bilan }) {
  const { realisationPct, avancementAnneePct } = bilan;
  if (realisationPct == null) return null;
  const enRetard = realisationPct + 15 < avancementAnneePct;
  return (
    <div className="mt-3">
      <div className="relative h-3 rounded-full bg-slate-800" aria-hidden="true">
        <div className={`h-full rounded-full ${enRetard ? "bg-amber-300" : "bg-emerald-400"}`} style={{ width: `${Math.min(100, realisationPct)}%` }} />
        {/* À mi-année, avoir encaissé la moitié de l'attendu est conforme. */}
        <span className="absolute -inset-y-1 w-0.5 rounded bg-slate-100" style={{ left: `calc(${Math.min(99, avancementAnneePct)}% - 1px)` }} />
      </div>
      <div className="flex justify-between gap-3 mt-1.5 text-micro text-slate-400">
        <span>{pctPlain(realisationPct, 0)} encaissés</span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-2.5 w-0.5 rounded bg-slate-100" /> année écoulée à {pctPlain(avancementAnneePct, 0)}
        </span>
      </div>
      {enRetard && (
        <p className="flex items-start gap-1.5 text-micro text-amber-300/90 mt-2">
          <Info size={11} className="shrink-0 mt-0.5" aria-hidden="true" />
          Nettement moins que prévu à cette date : un dividende a été réduit, ou un encaissement n&apos;a pas été saisi.
        </p>
      )}
    </div>
  );
}

function ParAnnee({ projection, horizon, setHorizon, taux, choix, setChoix, tauxManuel, setTauxManuel }) {
  const { serie, croissance, dernierProjete, cumulProjete, tauxRetenu } = projection;
  return (
    <div className="mt-5 pt-4 border-t border-slate-800">
      {serie.length >= 2 && (
        <>
          <div className="h-48 sm:h-60">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={serie} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
                <CartesianGrid stroke="rgb(var(--c-slate-800))" vertical={false} />
                <XAxis dataKey="annee" tick={{ fill: "rgb(var(--c-slate-500))", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: "rgb(var(--c-slate-500))", fontSize: 11 }} tickFormatter={compact} width={58} axisLine={false} tickLine={false} tickCount={4} />
                <Tooltip
                  cursor={{ fill: "rgb(var(--c-slate-800) / 0.4)" }}
                  contentStyle={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 8, fontSize: 12 }}
                  formatter={(v, nom) => [<span key="v" className="ghost-blur">{eur(v, 2)}</span>, nom]}
                />
                {/* Trois natures, trois couleurs : encaissé, année en cours
                    incomplète, projection. Les mélanger dans une barre uniforme
                    ferait passer une hypothèse pour un fait. */}
                <Bar dataKey="montant" name="Encaissé" stackId="a" radius={[4, 4, 0, 0]} maxBarSize={36}>
                  {serie.map((x) => <Cell key={x.annee} fill={x.partielle ? EN_COURS : ENCAISSE} />)}
                </Bar>
                <Bar dataKey="projete" name="Projeté" stackId="a" radius={[4, 4, 0, 0]} maxBarSize={36} fill={PROJETE} fillOpacity={0.55} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1 text-micro text-slate-400">
            {[[ENCAISSE, "Encaissé"], [EN_COURS, "Année en cours"], ...(dernierProjete != null ? [[PROJETE, "Projeté"]] : [])].map(([c, nom]) => (
              <span key={nom} className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm" style={{ background: c }} /> {nom}</span>
            ))}
          </div>
        </>
      )}

      {dernierProjete != null && (
        <>
          <p className="text-sm text-slate-300 mt-3">
            Si tes dividendes changeaient de {pct(tauxRetenu)} par an : dans {horizon} ans, environ <span className="font-data tabular-nums text-violet-300 ghost-blur">{eur(dernierProjete)}</span> par
            an, et <span className="font-data tabular-nums ghost-blur">{eur(cumulProjete)}</span> cumulés d&apos;ici là.
          </p>
          <ChoixTaux
            taux={taux}
            choix={tauxManuel === "" ? choix : null}
            onChoisir={(id) => {
              setChoix(id);
              setTauxManuel("");
            }}
            libelle="Hausse des dividendes par an"
          />
        </>
      )}
      <Depliant titre={dernierProjete != null ? "Régler la projection" : "Projeter mes dividendes"}>
        <div className="flex flex-wrap items-end gap-4">
          <div role="group" aria-label="Horizon de projection" className="flex gap-1">
            {[5, 10].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setHorizon(n)}
                aria-pressed={horizon === n}
                className={`btn-flash rounded-lg border px-2.5 py-1 ${horizon === n ? "text-emerald-300 border-emerald-500/50 bg-emerald-500/10" : "border-slate-700 hover:text-slate-200"}`}
              >
                {n} ans
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2">
            Autre hausse par an (%)
            <input
              type="number"
              step="0.5"
              value={tauxManuel}
              onChange={(e) => setTauxManuel(e.target.value)}
              placeholder="—"
              className="w-20 bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-sm font-data tabular-nums focus:outline-none focus:border-emerald-400/60"
            />
          </label>
        </div>
        <p className="mt-2 max-w-prose">
          {croissance.tauxPct == null && "« Le tien » apparaîtra après deux années pleines d'encaissements. "}
          Hausse constante à partir du dividende attendu sur douze mois, en gardant les mêmes lignes : une hypothèse, pas une promesse.
        </p>
      </Depliant>
    </div>
  );
}

/** Encaissé par action depuis l'origine, en barres. */
function ParAction({ parActif, noms }) {
  const [tout, setTout] = useState(false);
  if (parActif.length === 0) return null;
  const max = parActif[0].montant;
  const reste = parActif.length - VISIBLES;
  return (
    <Card accent={CARD_THEMES.emerald}>
      <CardLabel icon={Coins}>Encaissé par action</CardLabel>
      <ul className="flex flex-col gap-2 mt-1">
        {(tout ? parActif : parActif.slice(0, VISIBLES)).map((a) => (
          <li key={a.actif} className="flex items-center gap-2 text-sm">
            <span aria-hidden="true" className="shrink-0"><AssetLogo ticker={a.actif} size="xs" /></span>
            <span className="w-24 sm:w-40 shrink-0 truncate text-slate-200">{noms.get(a.actif) || a.actif}</span>
            <span className="flex-1" aria-hidden="true">
              <span className="block h-2 rounded-r-full bg-emerald-400" style={{ width: `${Math.max(2, (a.montant / max) * 100)}%` }} />
            </span>
            <span className="w-16 shrink-0 text-right font-data tabular-nums text-slate-200 ghost-blur">{eur(a.montant)}</span>
          </li>
        ))}
      </ul>
      {reste > 0 && (
        <VoirPlus ouvert={tout} onClick={() => setTout((t) => !t)}>
          {tout ? "Voir moins" : reste > 1 ? `Voir les ${reste} autres` : "Voir la dernière"}
        </VoirPlus>
      )}
    </Card>
  );
}

/**
 * Dividendes encaissés face aux dividendes attendus.
 *
 * Deux chiffres coexistaient sans jamais se rencontrer : le rendement
 * théorique, calculé depuis le dividende annoncé par action, et les
 * encaissements réels enregistrés dans le journal d'opérations. Les confronter
 * révèle les coupures de dividende et les saisies oubliées — et la série
 * année par année montre si le dividende croît, ce qu'un rendement instantané
 * ne dit jamais.
 */
export default function SuiviDividendes({ bourse }) {
  const positions = useMemo(() => bourse?.positions || [], [bourse]);
  const operations = useMemo(() => bourse?.operations || [], [bourse]);

  const [horizon, setHorizon] = useState(10);
  // Prudent, moyen, ou la hausse mesurée sur l'historique ; un taux saisi passe
  // devant les trois.
  const [choix, setChoix] = useState(TAUX_PAR_DEFAUT);
  const [tauxManuel, setTauxManuel] = useState("");

  const attendu = useMemo(() => totalAttendu(positions), [positions]);
  const projection = useMemo(
    () =>
      serieAvecProjection(operations, positions, {
        anneesProjection: horizon,
        // Sans taux forcé, le calcul retient la hausse mesurée : « Le tien ».
        tauxForce: tauxManuel !== "" ? lireNombre(tauxManuel) : (REPERES_TAUX.dividendes[choix] ?? null),
      }),
    [operations, positions, horizon, choix, tauxManuel]
  );
  const bilan = useMemo(() => comparerAttenduPercu(operations, positions), [operations, positions]);
  const yoc = useMemo(() => rendementSurPrixDeRevient(positions), [positions]);
  // Retenue à la source étrangère, définitivement perdue dans un PEA. Elle est
  // invisible sur les rendements affichés — un titre allemand à 4 % n'en
  // rapporte que 3,4 % — et elle change donc le classement des lignes.
  const retenue = useMemo(() => totalRetenueSource(positions, bourse?.envelope), [positions, bourse?.envelope]);
  const parActif = useMemo(() => percusParActif(operations), [operations]);
  const noms = useMemo(
    () => new Map([...Object.entries(bourse?.noms || {}), ...positions.map((p) => [p.ticker, p.name])].map(([t, n]) => [String(t).toUpperCase(), n])),
    [bourse?.noms, positions]
  );

  if (projection.serie.length === 0 && attendu === 0) {
    return (
      <Card accent={CARD_THEMES.emerald}>
        <CardLabel icon={Coins}>Dividendes</CardLabel>
        <EmptyState picto="dividendes" titre="Aucun dividende suivi">
          Renseigne le dividende annuel par action de tes lignes, ou saisis un encaissement dans le journal d&apos;opérations.
        </EmptyState>
      </Card>
    );
  }

  const { croissance } = projection;
  const annees = projection.serie.filter((s) => s.croissancePct != null);
  const chiffres = [
    {
      id: "yoc", libelle: "Sur ton prix d'achat", valeur: yoc == null ? "—" : pctPlain(yoc, 2),
      detail: "Dividende attendu par an, rapporté à ce que tu as payé. Il ne bouge pas avec le cours, seulement quand le dividende change.",
    },
    {
      id: "croissance", libelle: "Croissance par an", valeur: croissance.tauxPct == null ? "—" : pct(croissance.tauxPct),
      ton: croissance.tauxPct == null ? "text-slate-500" : croissance.tauxPct >= 0 ? "text-emerald-400" : "text-rose-400",
      detail: croissance.tauxPct == null
        ? "Il faut deux années pleines d'encaissements pour la mesurer."
        : `Par an, mesurée sur tes encaissements, de ${croissance.premiere} à ${croissance.derniere}. ${annees.map((s) => `${s.annee} : ${pct(s.croissancePct)}`).join(" · ")}`,
    },
    ...(retenue > 0
      ? [{
          id: "retenue", libelle: "Impôt étranger perdu", ton: "text-amber-300",
          valeur: <span className="ghost-blur">{eur(-retenue)}</span>,
          detail: `Par an, prélevé à la source par d'autres pays : dans un ${bourse?.envelope}, pas d'impôt français dont le déduire. À rendement égal, une action française rapporte donc plus.`,
        }]
      : []),
  ];

  return (
    <>
      <Card accent={CARD_THEMES.emerald}>
        <CardLabel icon={Coins}>Dividendes</CardLabel>
        <p className="flex items-baseline gap-x-2 flex-wrap">
          <span className="font-display text-3xl text-emerald-400 ghost-blur">{eur(bilan.percu)}</span>
          <span className="text-xs text-slate-400">
            perçus cette année, sur <span className="font-data tabular-nums text-slate-200 ghost-blur">{eur(attendu)}</span> attendus par an
          </span>
        </p>
        <Avancement bilan={bilan} />
        <div className="mt-4"><ChiffresCles chiffres={chiffres} /></div>
        <ParAnnee
          projection={projection} horizon={horizon} setHorizon={setHorizon}
          taux={tauxAuChoix(REPERES_TAUX.dividendes, croissance.tauxPct)} choix={choix} setChoix={setChoix}
          tauxManuel={tauxManuel} setTauxManuel={setTauxManuel}
        />
      </Card>
      <ParAction parActif={parActif} noms={noms} />
    </>
  );
}
