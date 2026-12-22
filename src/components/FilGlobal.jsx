import { useEffect, useMemo, useState } from "react";
import { Newspaper, ExternalLink, Loader2 } from "lucide-react";
import { CarteRepliable, CARD_THEMES } from "./ui";
import { fetchCalendarEvents } from "../lib/api";
import { usePersistentState } from "../lib/storage";
import { todayIso } from "../lib/finance";
import { memoriserEvenements, filDesLignes } from "../lib/filActualite";
import { tonDe, jour, dateLongue, parMois } from "../lib/filAffichage";

/** Les sources ne sont relues qu'au bout de six heures : une annonce n'est pas un cours. */
const FRAICHEUR_MS = 6 * 3600_000;
/** Au-delà, une annonce jamais vue n'est plus une nouvelle (ligne achetée hier, par exemple). */
const JOURS_NOUVEAU = 30;
const VISIBLES = 80;

/**
 * Fil d'actualité de TOUTES les lignes détenues, dans l'ordre, avec ce qui est
 * nouveau depuis la dernière visite. Même mémoire que le fil d'une valeur
 * (`filActualite`). Aucun résumé n'est demandé d'ici : toucher une annonce
 * ouvre la fiche, où il se demande.
 */
export default function FilGlobal({ positions = [], onOuvrir }) {
  const [memoire, setMemoire] = usePersistentState("filActualite", {});
  const [etat, setEtat] = usePersistentState("filGlobalVus", {});
  // Ce qui était déjà vu EN ARRIVANT : les pastilles restent le temps de la visite.
  const [dejaVus] = useState(() => (Array.isArray(etat?.cles) ? new Set(etat.cles) : null));
  const [replie, setReplie] = useState(true);
  const [type, setType] = useState(null);
  const [arrivee] = useState(() => Date.now());
  const [panne, setPanne] = useState(null); // lignes dont la lecture a échoué

  const lignes = useMemo(() => positions.filter((p) => Number(p?.quantity) > 0 && p.ticker), [positions]);
  const symboles = [...new Set(lignes.map((p) => p.ticker))].sort().join(",");
  const dejaLu = etat?.symboles === symboles && arrivee - (etat?.luLe || 0) < FRAICHEUR_MS;
  const lecture = dejaLu ? "ok" : panne === symboles ? "panne" : "chargement";

  useEffect(() => {
    if (!symboles || dejaLu) return undefined;
    let annule = false;
    fetchCalendarEvents(symboles.split(","))
      .then((resultats) => {
        if (annule) return;
        const lus = (resultats || []).filter((r) => r.ok);
        setMemoire((m) => memoriserEvenements(m, lus.flatMap((r) => r.events), todayIso()));
        if (lus.length > 0) setEtat((e) => ({ ...e, symboles, luLe: Date.now() }));
        else setPanne(symboles);
      })
      .catch(() => !annule && setPanne(symboles));
    return () => {
      annule = true;
    };
  }, [symboles, dejaLu, setMemoire, setEtat]);

  const fil = useMemo(() => filDesLignes(memoire, lignes), [memoire, lignes]);
  const limite = todayIso(new Date(arrivee - JOURS_NOUVEAU * 86_400_000));
  const recentes = fil.filter((a) => a.date >= limite);
  const nouvelle = (a) => dejaVus != null && a.date >= limite && !dejaVus.has(a.cle);
  const nouvelles = recentes.filter(nouvelle).length;

  // Vu = déplié. À la toute première visite, tout ce qui est déjà là l'est aussi.
  const clesRecentes = recentes.map((a) => a.cle).join("\n");
  useEffect(() => {
    if ((replie && dejaVus != null) || lecture === "chargement") return;
    setEtat((e) => ((e?.cles || []).join("\n") === clesRecentes && e?.cles ? e : { ...e, cles: clesRecentes ? clesRecentes.split("\n") : [] }));
  }, [replie, dejaVus, lecture, clesRecentes, setEtat]);

  if (!symboles) return null;

  const types = [...new Set(fil.map((a) => a.type))];
  const filtre = type ? fil.filter((a) => a.type === type) : fil;
  const affichees = filtre.slice(0, VISIBLES);
  const resume = [
    fil.length === 0
      ? lecture === "chargement" ? "Recherche des annonces…" : "Aucune annonce connue"
      : `dernière le ${jour(fil[0].date)} : ${fil[0].societe}, ${fil[0].label}`,
    lecture === "panne" && "source indisponible",
  ].filter(Boolean).join(" · ");

  return (
    <CarteRepliable
      titre="Actualité de tes lignes"
      icon={Newspaper}
      accent={CARD_THEMES.cyan}
      replie={replie}
      onBasculer={() => setReplie((r) => !r)}
      resume={
        <>
          {nouvelles > 0 && (
            <span className="mr-2 rounded-full bg-cyan-300 px-2 py-0.5 text-micro font-semibold text-slate-950">
              {nouvelles} nouvelle{nouvelles > 1 ? "s" : ""}
            </span>
          )}
          {resume}
        </>
      }
    >
      {types.length > 1 && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Type d'annonce">
          {[null, ...types].map((t) => (
            <button
              key={t ?? "tout"}
              type="button"
              aria-pressed={type === t}
              onClick={() => setType(t)}
              className={`rounded-lg border px-2.5 py-1 text-micro transition-colors ${
                type === t ? "border-cyan-400/50 bg-cyan-500/10 text-cyan-200" : "border-slate-800 text-slate-400 hover:text-slate-200"
              }`}
            >
              {t ?? "Tout"}
            </button>
          ))}
        </div>
      )}
      {lecture === "chargement" && (
        <p className="flex items-center gap-1.5 text-micro text-slate-500 mt-3">
          <Loader2 size={12} className="animate-spin" aria-hidden="true" /> Recherche des annonces…
        </p>
      )}
      {fil.length === 0 && lecture !== "chargement" && (
        <p className="text-sm text-slate-400">
          {lecture === "panne"
            ? "La source ne répond pas pour le moment. Reviens un peu plus tard."
            : "Aucune annonce connue : le fil couvre les sociétés françaises et américaines, pas les ETF."}
        </p>
      )}
      {fil.length > 0 && (
        <div className="mt-3 max-h-[26rem] overflow-y-auto overscroll-contain pr-2 flex flex-col gap-4" role="region" aria-label="Annonces de tes lignes, de la plus récente à la plus ancienne" tabIndex={0}>
          {parMois(affichees).map((groupe) => (
            <section key={groupe.cle} aria-label={groupe.libelle}>
              <h4 className="text-micro uppercase tracking-wider text-slate-500 mb-1">{groupe.libelle}</h4>
              <ul>
                {groupe.annonces.map((a) => (
                  <li key={a.cle} className="flex items-baseline gap-3 border-b border-slate-800/50 last:border-0 py-1.5">
                    <time dateTime={a.date} title={dateLongue(a.date)} className="w-14 shrink-0 font-data text-micro tabular-nums text-slate-500">
                      {jour(a.date)}
                    </time>
                    <button type="button" onClick={() => onOuvrir?.(a.ticker)} className="group min-w-0 flex-1 text-left">
                      <span className="text-sm font-medium text-slate-100 group-hover:text-cyan-200">{a.societe}</span>
                      <span className={`ml-2 text-micro ${tonDe(a.type).texte}`}>{a.type}</span>
                      {nouvelle(a) && <span className="ml-2 rounded-full bg-cyan-300 px-1.5 text-micro font-semibold text-slate-950">nouveau</span>}
                      {a.label !== a.type && <span className="block text-xs text-slate-400">{a.label}</span>}
                    </button>
                    {a.lien && (
                      <a href={a.lien} target="_blank" rel="noopener noreferrer" aria-label={`Document de ${a.societe} du ${dateLongue(a.date)}`} className="shrink-0 p-1 text-sky-400 hover:text-sky-300">
                        <ExternalLink size={12} aria-hidden="true" />
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {filtre.length > VISIBLES && <p className="text-micro text-slate-500">Les plus anciennes sont dans la fiche de chaque action.</p>}
        </div>
      )}
    </CarteRepliable>
  );
}
