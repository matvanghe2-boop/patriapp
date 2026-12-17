import { useEffect, useMemo, useState } from "react";
import { Newspaper, ExternalLink, Loader2, AlertTriangle } from "lucide-react";
import { CarteRepliable, EmptyState, CARD_THEMES } from "./ui";
import { fetchCalendarEvents } from "../lib/api";
import { usePersistentState } from "../lib/storage";
import { todayIso } from "../lib/finance";
import { memoriserEvenements, filDe } from "../lib/filActualite";
import { useResumePublication, lienResumable } from "../lib/useResumePublication";
import { libelleEvolution, tonEvolution } from "../lib/publications";

/**
 * Fil d'actualité d'une action, dans sa fiche Marché : ce que la société a
 * annoncé, dans l'ordre, sur une frise datée.
 *
 * Le calendrier a déjà ces événements, mais un par un et dans une fenêtre de
 * quelques mois. Ici on lit l'histoire d'un coup, et elle s'allonge d'une
 * visite à l'autre (voir `filActualite.js`).
 *
 * AUCUN RÉSUMÉ AUTOMATIQUE. Un résumé coûte du quota de modèle et exige un
 * compte : le fil montre celui qui existe déjà (fait depuis le calendrier ou
 * d'ici), et propose un bouton pour les autres. Ouvrir une fiche ne déclenche
 * jamais d'appel au modèle.
 *
 * REPLIÉ PAR DÉFAUT. La fiche Marché est déjà longue : le fil n'y ajoute
 * qu'une ligne (nombre d'annonces, la dernière) tant qu'on ne le déplie pas,
 * et déplié, sa hauteur est bornée — la frise défile à l'intérieur au lieu
 * d'allonger l'onglet de toute l'histoire de la société.
 *
 * Rien du portefeuille ne part : le calendrier ne reçoit que le symbole.
 */

// Mêmes familles de couleurs que le calendrier : vert pour les dividendes,
// bleu pour les résultats et le chiffre d'affaires, violet pour les
// assemblées, gris pour le reste.
const TONS = {
  Dividende: { point: "bg-emerald-400", texte: "text-emerald-300" },
  Résultats: { point: "bg-sky-400", texte: "text-sky-300" },
  "Chiffre d'affaires": { point: "bg-cyan-400", texte: "text-cyan-300" },
  "Assemblée Générale": { point: "bg-violet-400", texte: "text-violet-300" },
  Communication: { point: "bg-slate-400", texte: "text-slate-300" },
};
const tonDe = (type) => TONS[type] || TONS.Communication;

const SOURCES = {
  yahoo: "Yahoo Finance",
  "sec-edgar": "SEC EDGAR",
  "info-financiere": "info-financiere.gouv.fr",
};

const FORMAT_JOUR = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });
const FORMAT_MOIS = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });
const enDate = (iso) => new Date(`${iso}T00:00:00Z`);
const jour = (iso) => FORMAT_JOUR.format(enDate(iso));
const mois = (iso) => {
  const texte = FORMAT_MOIS.format(enDate(iso));
  return texte.charAt(0).toUpperCase() + texte.slice(1);
};
const dateLongue = (iso) => enDate(iso).toLocaleDateString("fr-FR", { timeZone: "UTC" });

/** Annonces regroupées par mois, dans l'ordre du fil. */
function parMois(annonces) {
  const groupes = [];
  for (const a of annonces) {
    const cle = a.date.slice(0, 7);
    const dernier = groupes[groupes.length - 1];
    if (dernier?.cle === cle) dernier.annonces.push(a);
    else groupes.push({ cle, libelle: mois(a.date), annonces: [a] });
  }
  return groupes;
}

function Resume({ publication }) {
  return (
    <div className="mt-1.5 rounded-lg border border-slate-800 bg-slate-950/50 px-2.5 py-2">
      {publication.resume && <p className="text-xs text-slate-300">{publication.resume}</p>}
      {publication.guidance && (
        <p className="text-micro mt-1">
          <span className={tonEvolution(publication.evolutionGuidance?.sens)}>
            {libelleEvolution(publication.evolutionGuidance?.sens)}
          </span>
          {publication.guidance.texte && <span className="text-slate-400"> — {publication.guidance.texte}</span>}
        </p>
      )}
      {publication.fiable === false && (
        <p
          className="flex items-center gap-1 text-micro text-amber-300 mt-1"
          title="Au moins un chiffre avancé par le modèle est introuvable dans le texte source : il a été retiré."
        >
          <AlertTriangle size={11} aria-hidden="true" /> Résumé incertain
        </p>
      )}
    </div>
  );
}

export default function FilActualite({ symbole, nom }) {
  const [memoire, setMemoire] = usePersistentState("filActualite", {});
  const { publications, resumer } = useResumePublication(symbole, nom || symbole);
  // État de la lecture de la source, rattaché au symbole : celui du titre
  // précédent ne doit jamais s'afficher sous le suivant.
  const [lecture, setLecture] = useState({ symbole: null, statut: "attente", partiel: false });
  const [enCours, setEnCours] = useState(null);
  const [erreurs, setErreurs] = useState({});
  // Préférence de lecture du moment, non persistée : la fiche s'ouvre
  // toujours courte.
  const [replie, setReplie] = useState(true);

  useEffect(() => {
    if (!symbole) return undefined;
    let annule = false;
    // Effet de CHARGEMENT : le témoin est levé avant l'appel.
    setLecture({ symbole, statut: "chargement", partiel: false });
    setErreurs({});
    fetchCalendarEvents([symbole])
      .then((resultats) => {
        if (annule) return;
        const ligne = (resultats || []).find((r) => String(r.symbol).toUpperCase() === symbole.toUpperCase()) || resultats?.[0];
        if (ligne?.ok) {
          // Écriture VOULUE, pas automatique : une écriture automatique garde
          // l'horodatage d'origine et perdrait toujours face au cloud — la
          // mémoire d'un compte connecté n'y grandirait jamais.
          setMemoire((m) => memoriserEvenements(m, ligne.events, todayIso()));
        }
        setLecture({ symbole, statut: ligne?.ok ? "ok" : "panne", partiel: Boolean(ligne?.partiel) });
      })
      .catch(() => {
        if (!annule) setLecture({ symbole, statut: "panne", partiel: false });
      });
    return () => {
      annule = true;
    };
  }, [symbole, setMemoire]);

  const fil = useMemo(() => filDe(memoire, publications, symbole), [memoire, publications, symbole]);
  const etat = lecture.symbole === symbole ? lecture : { statut: "chargement", partiel: false };

  const resumerAnnonce = async (annonce) => {
    setEnCours(annonce.cle);
    setErreurs((e) => ({ ...e, [annonce.cle]: null }));
    try {
      const r = await resumer({ url: annonce.lien });
      if (!r.ok) setErreurs((e) => ({ ...e, [annonce.cle]: r.motif || "Résumé indisponible pour le moment." }));
    } catch (err) {
      setErreurs((e) => ({ ...e, [annonce.cle]: err.message || "Le résumé n'a pas pu être produit." }));
    } finally {
      setEnCours(null);
    }
  };

  // Ce que dit la carte repliée : combien d'annonces, et la dernière.
  const derniere = fil[0];
  const resume =
    fil.length > 0
      ? `${fil.length} annonce${fil.length > 1 ? "s" : ""} · dernière le ${jour(derniere.date)} : ${derniere.label}`
      : etat.statut === "chargement"
        ? "Recherche des annonces…"
        : "Aucune annonce connue pour cette valeur";

  return (
    <CarteRepliable
      titre="Fil d'actualité"
      icon={Newspaper}
      accent={CARD_THEMES.cyan}
      replie={replie}
      onBasculer={() => setReplie((r) => !r)}
      resume={etat.statut === "panne" ? `${resume} · source indisponible` : resume}
    >
      <p className="text-micro text-slate-500">
        Communiqués déposés et événements passés du calendrier, gardés d&apos;une visite à l&apos;autre.
      </p>

      {etat.statut === "panne" && (
        <p className="flex items-start gap-1.5 text-micro text-amber-300 mt-2">
          <AlertTriangle size={12} className="shrink-0 mt-0.5" aria-hidden="true" />
          La source ne répond pas : le fil montre ce qui avait déjà été gardé.
        </p>
      )}
      {etat.partiel && (
        <p className="flex items-start gap-1.5 text-micro text-amber-300 mt-2">
          <AlertTriangle size={12} className="shrink-0 mt-0.5" aria-hidden="true" />
          Yahoo n&apos;a pas répondu : les dividendes et dates de résultats récents peuvent manquer.
        </p>
      )}

      {fil.length === 0 ? (
        etat.statut === "chargement" ? (
          <p className="flex items-center gap-1.5 text-micro text-slate-500 mt-3">
            <Loader2 size={12} className="animate-spin" aria-hidden="true" /> Recherche des annonces…
          </p>
        ) : (
          <EmptyState picto="calendrier" titre="Aucune annonce trouvée pour cette valeur.">
            Le fil ne couvre que les sociétés françaises (communiqués déposés auprès de l&apos;AMF) et américaines
            (dépôts SEC), plus les dates passées de résultats et de dividendes connues de Yahoo. Aucune date n&apos;est
            inventée.
          </EmptyState>
        )
      ) : (
        // Hauteur bornée : déplié, le fil défile sur place au lieu d'allonger
        // l'onglet. `overscroll-contain` évite qu'arrivé au bout, la molette
        // fasse défiler toute la page.
        <div
          className="mt-3 max-h-[26rem] overflow-y-auto overscroll-contain pr-2 flex flex-col gap-4"
          role="region"
          aria-label="Annonces de la société, de la plus récente à la plus ancienne"
          tabIndex={0}
        >
          {parMois(fil).map((groupe) => (
            <section key={groupe.cle} aria-label={groupe.libelle}>
              <h4 className="text-micro uppercase tracking-wider text-slate-500 mb-2">{groupe.libelle}</h4>
              <ol className="relative border-l border-slate-800 ml-1.5 flex flex-col gap-3">
                {groupe.annonces.map((a) => {
                  const ton = tonDe(a.type);
                  const lien = lienResumable(a.lien);
                  return (
                    <li key={a.cle} className="relative pl-4">
                      <span
                        className={`absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full ring-2 ring-slate-950 ${ton.point}`}
                        aria-hidden="true"
                      />
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <time dateTime={a.date} title={dateLongue(a.date)} className="font-data text-micro text-slate-400 tabular-nums">
                          {jour(a.date)}
                        </time>
                        <span className={`text-micro font-semibold uppercase tracking-wide ${ton.texte}`}>
                          {a.resumeSeul ? "Résumé" : a.type}
                        </span>
                        {SOURCES[a.fournisseur] && <span className="text-micro text-slate-600">{SOURCES[a.fournisseur]}</span>}
                      </div>
                      <p className="text-sm text-slate-200 mt-0.5">{a.label}</p>

                      {a.publication && <Resume publication={a.publication} />}

                      <div className="flex flex-wrap items-center gap-3 mt-1">
                        {a.lien && (
                          <a
                            href={a.lien}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-micro text-sky-400 hover:text-sky-300"
                          >
                            <ExternalLink size={10} aria-hidden="true" /> Document
                          </a>
                        )}
                        {!a.publication && lien && (
                          <button
                            type="button"
                            onClick={() => resumerAnnonce(a)}
                            disabled={enCours !== null}
                            aria-label={`Résumer l'annonce du ${dateLongue(a.date)}`}
                            className="inline-flex items-center gap-1 text-micro text-cyan-300 hover:text-cyan-200 disabled:opacity-40"
                          >
                            {enCours === a.cle && <Loader2 size={11} className="animate-spin" aria-hidden="true" />}
                            Résumer
                          </button>
                        )}
                      </div>
                      {erreurs[a.cle] && <p className="text-micro text-amber-300 mt-1">{erreurs[a.cle]}</p>}
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </div>
      )}
    </CarteRepliable>
  );
}
