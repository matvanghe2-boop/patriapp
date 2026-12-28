import { useEffect, useMemo, useState } from "react";
import { Waves } from "lucide-react";
import { CarteRepliable, Skeleton } from "../ui";
import Explication from "../performance/Explication";
import { FACTEURS, SEMAINES_MIN, sensibilites, symboleChange } from "../../../shared/analyse/sensibilites.js";
import { nombreFr } from "../../../shared/analyse/format.js";
import { fetchHistory } from "../../lib/api";
import { compositionDe } from "../../lib/compositionEtf";
import { valeurPosition } from "../../lib/finance";
import { couleurTon } from "./morceaux";

/**
 * À quoi le portefeuille entier est sensible, fonds compris, et quels fonds
 * font double emploi. Le calcul se fait sur l'appareil : la requête ne porte
 * que des symboles, jamais un poids.
 */

/** Fonds qui suivent le même indice : en détenir deux n'ajoute aucune diversification. */
export function fondsEnDouble(positions) {
  const parIndice = new Map();
  for (const p of positions) {
    const indice = valeurPosition(p) > 0 && compositionDe(p.ticker)?.indice;
    if (indice) parIndice.set(indice, new Set([...(parIndice.get(indice) ?? []), p.name || p.ticker]));
  }
  return [...parIndice].filter(([, noms]) => noms.size > 1).map(([indice, noms]) => ({ indice, noms: [...noms] }));
}

/** Cours des lignes, des facteurs, puis des changes que les lignes réclament. Seuls des symboles partent. */
async function chargerCours(tickers) {
  const lire = async (symboles) => ((await fetchHistory(symboles, "5y", "1wk")) || []).filter((x) => x?.ok);
  const facteurs = FACTEURS.flatMap((f) => f.symboles);
  const cours = await lire([...tickers, ...facteurs]);
  const devises = Object.fromEntries(cours.map((x) => [String(x.symbol).toUpperCase(), x.currency ?? null]));
  const changes = [...new Set(tickers.map((t) => devises[t] && symboleChange(devises[t])).filter((s) => s && !facteurs.includes(s)))].sort();
  if (changes.length > 0) cours.push(...(await lire(changes)));
  return { devises, series: Object.fromEntries(cours.map((x) => [String(x.symbol).toUpperCase(), x.series])) };
}

const signe = (v) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${nombreFr(Math.abs(v), 1)} %`;

function Effet({ facteur, max }) {
  const { effetPct: v } = facteur;
  const largeur = (Math.abs(v) / max) * 50;
  return (
    <li className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 py-2 sm:grid-cols-[15rem_1fr_4.5rem]">
      <span className="text-xs text-slate-300">{facteur.libelle}</span>
      <span className="relative order-last col-span-2 block h-2 rounded-full bg-slate-800 sm:order-none sm:col-span-1" aria-hidden="true">
        <span className="absolute inset-y-0 left-1/2 w-px bg-slate-600" />
        {facteur.net && <span className="absolute inset-y-0 rounded-full" style={{ width: `${largeur}%`, left: v < 0 ? `${50 - largeur}%` : "50%", background: couleurTon(v < 0 ? "defavorable" : "favorable") }} />}
      </span>
      <span className={`text-right font-data text-sm tabular-nums ${facteur.net ? "text-slate-100" : "text-slate-500"}`}>{facteur.net ? signe(v) : "incertain"}</span>
    </li>
  );
}

export default function Sensibilites({ positions = [], replie, onBasculer }) {
  const lignes = useMemo(() => {
    const parTicker = new Map();
    for (const p of positions) {
      const v = valeurPosition(p);
      const t = String(p.ticker ?? "").toUpperCase();
      if (t && v > 0) parTicker.set(t, (parTicker.get(t) ?? 0) + v);
    }
    // La route accepte quarante symboles par appel, facteurs compris.
    return [...parTicker].sort((a, b) => b[1] - a[1]).slice(0, 30).map(([ticker, poids]) => ({ ticker, poids }));
  }, [positions]);
  const cle = lignes.map((l) => l.ticker).sort().join(",");
  const [charge, setCharge] = useState(null);
  const [erreur, setErreur] = useState("");

  useEffect(() => {
    if (replie || !cle) return undefined;
    let annule = false;
    chargerCours(cle.split(","))
      .then((r) => !annule && setCharge({ cle, ...r }))
      .catch(() => !annule && setErreur("Les cours sont indisponibles pour le moment : réessaie plus tard."));
    return () => {
      annule = true;
    };
  }, [cle, replie]);

  const lu = charge?.cle === cle ? charge : null;
  const resultat = useMemo(
    () => (lu ? sensibilites(lignes.map((l) => ({ ...l, serie: lu.series[l.ticker] ?? [], devise: lu.devises[l.ticker] ?? null })), lu.series) : null),
    [lu, lignes]
  );
  const doubles = useMemo(() => fondsEnDouble(positions), [positions]);
  if (lignes.length === 0) return null;
  const max = Math.max(10, ...(resultat?.facteurs.map((f) => Math.abs(f.effetPct)) ?? []));

  return (
    <CarteRepliable titre="Sensibilité du portefeuille" icon={Waves} replie={replie} onBasculer={onBasculer} resume={resultat ? `actions −10 % : ${signe(resultat.facteurs[0].effetPct)}` : null}>
      {erreur ? (
        <p role="alert" className="mt-1 text-xs text-amber-300/90">{erreur}</p>
      ) : !lu ? (
        <div className="mt-3 flex flex-col gap-3" aria-label="Chargement des cours">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-6 w-full" />)}</div>
      ) : !resultat ? (
        <p className="mt-1 text-xs text-slate-500">Il faut au moins {SEMAINES_MIN} semaines de cours communes à tes lignes pour le mesurer.</p>
      ) : (
        <>
        <p className="mt-2 flex justify-between gap-4 text-micro text-slate-500"><span>Si…</span><span>Ton portefeuille</span></p>
        <ul className="divide-y divide-slate-800/60">{resultat.facteurs.map((f) => <Effet key={f.cle} facteur={f} max={max} />)}</ul>
        </>
      )}
      {doubles.map((d) => (
        <p key={d.indice} className="mt-3 text-xs text-slate-300">{d.noms.join(" et ")} suivent le même indice ({d.indice}) : les détenir ensemble n&apos;ajoute pas de diversification.</p>
      ))}
      {resultat && (
        <Explication>
          <p>Mesuré sur {resultat.semaines} semaines de cours, avec tes poids d&apos;aujourd&apos;hui et des cours convertis en euros. Les trois effets sont estimés ensemble, pour ne pas compter deux fois la même chose. Ils expliquent {nombreFr(Math.max(0, resultat.r2) * 100)} % des mouvements du portefeuille ; le reste vient des sociétés elles-mêmes.</p>
          {FACTEURS.map((f) => <p key={f.cle}>{f.libelle} : {f.aide.charAt(0).toLowerCase() + f.aide.slice(1)}</p>)}
          <p>« Incertain » : l&apos;effet mesuré se confond avec le hasard. Une sensibilité passée peut changer, surtout pendant un krach.</p>
        </Explication>
      )}
    </CarteRepliable>
  );
}
