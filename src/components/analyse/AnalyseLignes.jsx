import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronRight, Microscope, TriangleAlert } from "lucide-react";
import { CarteRepliable, Skeleton } from "../ui";
import { differe } from "../differe";
import Explication from "../performance/Explication";
import { garder } from "../../lib/chargeurs";
import { chargerAnalyse, dossierHorsUnivers, profilPondere, rangerLignes } from "../../lib/analyse";
import { FAMILLES } from "../../../shared/analyse/catalogue.js";
import { direChangement } from "../../../shared/analyse/diagnostic.js";
import { CaseNote, COURTS, dateLongue, secteurFr } from "./morceaux";
import { bilanEssai } from "./essai";

/**
 * Toutes les lignes d'un coup d'œil, notées par famille.
 *
 * Pas de note globale : une excellente société hors de prix aurait la même
 * qu'une société médiocre et bradée. Un clic ouvre le dossier, qui montre d'où
 * vient chaque note.
 */

const DossierValeur = differe(garder(() => import("./DossierValeur")), ({ reessayer }) => (
  <p role="alert" className="text-xs text-amber-300/90">Le dossier n&apos;a pas pu se charger. <button type="button" onClick={reessayer} className="underline">Réessayer</button></p>
));

const GRILLE = "grid grid-cols-7 gap-1 lg:w-[23rem] lg:shrink-0";
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;

function Ligne({ ligne, onOuvrir }) {
  const { dossier } = ligne;
  const graves = dossier.alertes.length;
  return (
    <li>
      <button
        type="button"
        onClick={() => onOuvrir(ligne.symbole)}
        className="btn-flash group flex w-full flex-col gap-2 rounded-lg px-2 py-2.5 text-left hover:bg-slate-800/40 lg:flex-row lg:items-center lg:justify-between lg:gap-4"
      >
        <span className="flex min-w-0 items-center justify-between gap-3 lg:flex-1">
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm text-slate-100">{ligne.nom}</span>
            <span className="block truncate text-micro text-slate-500">{secteurFr(dossier.titre.secteur)}</span>
          </span>
          {graves > 0 && (
            <span className={`flex shrink-0 items-center gap-1 text-micro ${dossier.alertes[0].gravite === 2 ? "etat-critique" : "etat-attention"}`} title={dossier.alertes.map((a) => a.texte).join("\n")}>
              <TriangleAlert size={12} aria-hidden="true" /> {pluriel(graves, "vigilance")}
            </span>
          )}
          <ChevronRight size={14} aria-hidden="true" className="shrink-0 text-slate-500 lg:hidden" />
        </span>
        <span className="flex items-center gap-2">
          <span className={`${GRILLE} flex-1 lg:flex-none`}>{dossier.notation.map((f) => <CaseNote key={f.cle} famille={f.cle} note={f.note} etat={f.etat} />)}</span>
          <ChevronRight size={14} aria-hidden="true" className="hidden shrink-0 text-slate-600 group-hover:text-slate-300 lg:block" />
        </span>
      </button>
    </li>
  );
}

/** Ce que l'essai sur le passé autorise à penser de ces notes : une phrase, le détail est replié. */
function Essai({ essai }) {
  const bilan = bilanEssai(essai);
  if (!bilan) return null;
  const { demontrees } = bilan;
  const muettes = FAMILLES.length - demontrees.length;
  return (
    <p className="mt-3 text-xs text-slate-400">
      Rejouées sur le passé, {muettes === FAMILLES.length ? "aucune de ces notes n'a" : `${muettes} de ces ${FAMILLES.length} notes n'ont`} rien prédit : elles décrivent une société, pas son cours futur.
    </p>
  );
}

function MethodeEssai({ essai }) {
  const bilan = bilanEssai(essai);
  if (!bilan) return null;
  const { europe, etatsUnis } = essai.volets;
  const { demontrees, sansEffet } = bilan;
  const an = (d) => d.slice(0, 4);
  return (
    <>
      <p>
        Essai sur le passé : à chaque trimestre, les sociétés ont été notées avec ce que l&apos;on savait alors, puis suivies trois mois.
        {demontrees.length > 0 && <> {demontrees.join(", ")} : les mieux notées ont ensuite fait un peu mieux.</>} {sansEffet.join(", ")} : aucun effet mesuré.
      </p>
      <p>
        Tendance et Stabilité ont été essayées sur {europe.societes} valeurs européennes ({an(europe.de)} à {an(europe.a)}) puis aux États-Unis ; les autres sur {etatsUnis.societes} sociétés
        américaines ({an(etatsUnis.de)} à {an(etatsUnis.a)}), seule source gratuite de comptes assez ancienne. Les sociétés disparues entre-temps manquent, ce qui embellit les
        résultats. Les prévisions des analystes n&apos;ont pas pu être éprouvées.
      </p>
    </>
  );
}

export default function AnalyseLignes({ positions = [], replie, onBasculer, onOuvrirMarche }) {
  const [analyse, setAnalyse] = useState(null);
  const [erreur, setErreur] = useState("");
  const [exterieurs, setExterieurs] = useState({});
  const [ouvert, setOuvert] = useState(null);

  useEffect(() => {
    if (replie) return undefined;
    let annule = false;
    chargerAnalyse()
      .then((a) => !annule && setAnalyse(a))
      .catch((e) => !annule && setErreur(e.message));
    return () => {
      annule = true;
    };
  }, [replie]);

  const lignes = useMemo(() => (analyse ? rangerLignes(positions, analyse) : null), [positions, analyse]);
  const aNoter = (lignes?.horsUnivers ?? []).map((l) => l.symbole).join(",");

  // Une à une : la même route sert la fiche de Marché, avec son quota.
  useEffect(() => {
    if (!analyse || !aNoter) return undefined;
    let annule = false;
    (async () => {
      for (const symbole of aNoter.split(",")) {
        const r = await dossierHorsUnivers(symbole, analyse).then((dossier) => ({ dossier })).catch((e) => ({ erreur: e.message }));
        if (annule) return;
        setExterieurs((x) => ({ ...x, [symbole]: r }));
      }
    })();
    return () => {
      annule = true;
    };
  }, [analyse, aNoter]);

  const fermer = useCallback(() => setOuvert(null), []);

  if (positions.length === 0) return null;

  const notees = lignes && [
    ...lignes.societes,
    ...lignes.horsUnivers.filter((l) => exterieurs[l.symbole]?.dossier).map((l) => ({ ...l, dossier: exterieurs[l.symbole].dossier })),
  ];
  const attente = lignes?.horsUnivers.filter((l) => !exterieurs[l.symbole]?.dossier) ?? [];
  const nbVigilances = notees?.reduce((s, l) => s + l.dossier.alertes.length, 0) ?? 0;
  const mouvements = notees?.flatMap((l) => l.dossier.changements.map((c) => ({ ...c, nom: l.nom }))).sort((a, b) => Math.abs(b.ecart) - Math.abs(a.ecart)) ?? [];
  const compareAu = notees?.find((l) => l.dossier.compareAu)?.dossier.compareAu;
  const profil = notees && profilPondere(notees);
  const dossierOuvert = notees?.find((l) => l.symbole === ouvert)?.dossier;

  return (
    <CarteRepliable
      titre="Analyse de tes sociétés"
      icon={Microscope}
      replie={replie}
      onBasculer={onBasculer}
      resume={notees ? `${pluriel(notees.length, "société")}, ${pluriel(nbVigilances, "vigilance")}` : null}
    >
      {erreur ? (
        <p role="alert" className="mt-1 text-xs text-amber-300/90">{erreur} Réessaie plus tard.</p>
      ) : !notees ? (
        <div className="mt-3 flex flex-col gap-3" aria-label="Chargement de l'analyse">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
      ) : (
        <>
          {notees.length > 0 && (
            <>
              <p className="mt-2 px-2 text-micro text-slate-500 lg:hidden">Note sur 100 : 50 est la médiane des sociétés comparables. Touche une ligne pour le détail.</p>
              <div className="mt-3 flex items-end justify-between gap-4 px-2 lg:pr-8">
                <span className="hidden text-micro text-slate-500 lg:block">Note sur 100 : 50 est la médiane des sociétés comparables</span>
                <span className={`${GRILLE} w-full`} aria-hidden="true">{FAMILLES.map((f) => <span key={f.cle} className="text-center text-micro text-slate-500" title={f.libelle}>{COURTS[f.cle]}</span>)}</span>
              </div>
              <ul className="mt-1 flex flex-col">
                {notees.map((l) => <Ligne key={l.symbole} ligne={l} onOuvrir={setOuvert} />)}
                {profil && (
                  <li className="mt-1 flex flex-col gap-2 border-t border-slate-800 px-2 py-2.5 lg:flex-row lg:items-center lg:justify-between lg:gap-4 lg:pr-8">
                    <span className="text-xs text-slate-400">Moyenne de tes sociétés, selon leur poids</span>
                    <span className={GRILLE}>{profil.map((f) => <CaseNote key={f.cle} famille={f.cle} note={f.note} />)}</span>
                  </li>
                )}
              </ul>
            </>
          )}

          {attente.length > 0 && (
            <ul className="mt-2 flex flex-col gap-1 px-2 text-micro text-slate-500">
              {attente.map((l) => (
                <li key={l.symbole}>
                  <span className="text-slate-400">{l.nom}</span> :{" "}
                  {exterieurs[l.symbole]?.erreur ? `non notée. ${exterieurs[l.symbole].erreur}` : "hors de l'univers suivi, notation en cours…"}
                </li>
              ))}
            </ul>
          )}

          {lignes.fonds.length > 0 && (
            <p className="mt-2 px-2 text-micro text-slate-500">
              Non analysable ici : {lignes.fonds.map((l) => l.nom).join(", ")}. Un fonds n&apos;a pas de comptes à lui.
            </p>
          )}

          {lignes.ignorees.length > 0 && (
            <p className="mt-2 px-2 text-micro text-slate-500">Sans cours ou sans symbole, donc non analysé : {lignes.ignorees.join(", ")}.</p>
          )}

          {compareAu && (
            <div className="mt-4 px-2">
              <h3 className="text-xs text-slate-300">Ce qui a changé depuis le {dateLongue(compareAu)}</h3>
              {mouvements.length === 0 ? (
                <p className="mt-1 text-xs text-slate-500">Aucune note n&apos;a bougé de façon notable.</p>
              ) : (
                <ul className="mt-1 flex flex-col gap-1 text-xs text-slate-400">
                  {mouvements.slice(0, 5).map((m) => <li key={`${m.nom}-${m.famille}`}><span className="text-slate-200">{m.nom}</span>, {direChangement(m)}</li>)}
                </ul>
              )}
            </div>
          )}

          <div className="px-2">
            {analyse.perime && <p className="mt-3 text-xs text-amber-300/90">Ce relevé date du {dateLongue(analyse.genereLe)}. Il est refait chaque dimanche : tu es peut-être hors ligne, ou la mise à jour a échoué.</p>}
            {notees.length > 0 && <Essai essai={analyse.essai} />}
            <Explication>
              <p>
                Relevé du {dateLongue(analyse.genereLe)} sur {analyse.titres.size} sociétés européennes, refait chaque dimanche. Chaque critère est classé parmi les sociétés du même
                secteur, ou toutes pour Tendance et Stabilité ; une note est la moyenne de ces rangs.
              </p>
              <p>Il n&apos;y a pas de note globale : elle mettrait à égalité une excellente société hors de prix et une société médiocre et bradée.</p>
              <MethodeEssai essai={analyse.essai} />
              <p>Tes quantités, tes montants et tes prix d&apos;achat ne quittent pas cet appareil. Ceci n&apos;est pas un conseil en investissement.</p>
            </Explication>
          </div>
        </>
      )}
      {dossierOuvert && <DossierValeur nom={notees.find((l) => l.symbole === ouvert).nom} dossier={dossierOuvert} essai={analyse.essai} onClose={fermer} onOuvrirMarche={onOuvrirMarche && ((s) => { fermer(); onOuvrirMarche(s); })} />}
    </CarteRepliable>
  );
}
