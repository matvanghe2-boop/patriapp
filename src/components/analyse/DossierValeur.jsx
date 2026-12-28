import { useEffect, useState } from "react";
import { ChevronDown, ExternalLink, Loader2, Sparkles, TriangleAlert } from "lucide-react";
import Modal from "../Modal";
import { PastilleEtat } from "../ui";
import PositionsVendeuses from "../PositionsVendeuses";
import Explication from "../performance/Explication";
import { critereParCle, familleParCle } from "../../../shared/analyse/catalogue.js";
import { direChangement, direRang, pointsSaillants } from "../../../shared/analyse/diagnostic.js";
import { formaterMesure, nombreFr } from "../../../shared/analyse/format.js";
import { lireNote } from "../../../shared/analyse/notation.js";
import { constatsDe } from "../../../shared/analyse/redaction.js";
import { fetchSignaux, redigerDossier } from "../../lib/api";
import { couleurTon, dateCourte, dateLongue, insecable, LigneCritere, Regle, secteurFr } from "./morceaux";
import { phraseEssai } from "./essai";

/**
 * Dossier d'une valeur : ce que disent ses comptes, son prix et son cours.
 *
 * Du plus grave au plus détaillé : les vigilances, ce qui a changé, les deux
 * extrêmes, puis les sept familles à déplier. Aucun montant détenu n'y figure,
 * et aucune phrase ne dit quoi faire de la ligne.
 */

const Titre = ({ children, note }) => (
  <h3 className="flex items-baseline justify-between gap-3 text-xs uppercase tracking-wider text-slate-500">
    {children}
    {note && <span className="normal-case tracking-normal text-micro">{note}</span>}
  </h3>
);

function Points({ titre, points }) {
  if (points.length === 0) return null;
  return (
    <div>
      <Titre>{titre}</Titre>
      <ul className="mt-2 flex flex-col gap-2.5">
        {points.map((p) => {
          const c = critereParCle(p.cle);
          return (
            <li key={p.cle} className="text-xs text-slate-300">
              <span className="flex items-baseline justify-between gap-3">
                <span>{c.libelle}</span>
                <span className="shrink-0 font-data tabular-nums text-slate-100">{formaterMesure(c, p.valeur)}</span>
              </span>
              <span className="block text-micro text-slate-500">{insecable(c.aide)}</span>
              <span className="block text-micro text-slate-400">{direRang(p.rang)}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Les six derniers relevés où cette famille avait une note. */
const notesPassees = (historique, cle) => historique.map((h) => ({ date: h.date, note: h.notes[cle] })).filter((h) => h.note != null).slice(-6);

function Famille({ famille, essai, passe }) {
  const [ouverte, setOuverte] = useState(false);
  const f = familleParCle(famille.cle);
  const lecture = lireNote(famille.note);
  return (
    <li className="border-t border-slate-800 first:border-t-0">
      <button type="button" aria-expanded={ouverte} onClick={() => setOuverte((o) => !o)} className="btn-flash grid w-full grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5 rounded py-3 text-left hover:bg-slate-800/40 sm:grid-cols-[13rem_1fr_auto]">
        <span className="min-w-0">
          <span className="block text-sm text-slate-100">{f.libelle}</span>
          <span className="block text-micro text-slate-500">{insecable(f.question)}</span>
        </span>
        <span className="order-last col-span-2 sm:order-none sm:col-span-1">
          {famille.note != null && <Regle rang={famille.note} ton={lecture.ton} />}
        </span>
        <span className="flex items-center gap-2">
          <span className="font-data text-lg tabular-nums" style={{ color: famille.note == null ? undefined : couleurTon(lecture.ton) }}>
            {famille.note == null ? <span className="text-xs text-slate-500">{famille.etat === "sansObjet" ? "sans objet" : "données insuffisantes"}</span> : nombreFr(famille.note)}
          </span>
          <ChevronDown size={14} aria-hidden="true" className={`shrink-0 text-slate-500 transition-transform ${ouverte ? "rotate-180" : ""}`} />
        </span>
      </button>
      {ouverte && (
        <div className="pb-3">
          <p className="text-micro text-slate-400">
            {famille.evalues} critère{famille.evalues > 1 ? "s" : ""} sur {famille.applicables} évalué{famille.evalues > 1 ? "s" : ""}. {phraseEssai(essai, famille.cle)}
          </p>
          {passe.length > 1 && (
            <p className="mt-1 text-micro text-slate-500">
              Notes passées : <span className="font-data tabular-nums">{passe.map((p) => `${dateCourte(p.date)} ${nombreFr(p.note)}`).join(" · ")}</span>
            </p>
          )}
          <ul className="mt-1 divide-y divide-slate-800/60">
            {famille.criteres.map((c) => <LigneCritere key={c.cle} critere={c} />)}
          </ul>
        </div>
      )}
    </li>
  );
}

const montant = (n, devise = "EUR") => {
  const [valeur, unite] = n >= 1e6 ? [nombreFr(n / 1e6, 1), "M"] : n >= 1e3 ? [nombreFr(n / 1e3), "k"] : [nombreFr(n), ""];
  return devise === "EUR" ? `${valeur} ${unite}€` : `${valeur}${unite && ` ${unite}`} (${devise ?? "devise non lue"})`;
};
const direOperation = (o) => (o.montant > 0 ? `${o.sens} de ${montant(o.montant, o.devise)}` : `${o.sens}, montant non lu`);

/** Le total ne porte que sur les montants lus en euros : le reste est dit à part. */
const direSens = ({ nombre, montant: m, horsTotal = 0 }, mot) => {
  if (nombre === 0) return `aucun${mot === "vente" ? "e" : ""} ${mot}`;
  const total = m > 0 ? ` (${montant(m)}${horsTotal > 0 ? `, dont ${horsTotal} hors total` : ""})` : "";
  return `${nombre} ${mot}${nombre > 1 ? "s" : ""}${total}`;
};

/** Ne rien avoir pu lire n'est pas n'avoir rien trouvé. */
function direDirigeants(d) {
  const s = d.illisibles > 1 ? "s" : "";
  if (d.lues === 0 && d.illisibles > 0) return `${d.illisibles} déclaration${s} publiée${s}, aucune lisible pour le moment. Ce n'est pas une absence de signal.`;
  const partiel = d.partiel ? " Seules les déclarations les plus récentes ont été lues." : "";
  const manque = d.illisibles > 0 ? ` ${d.illisibles} déclaration${s} illisible${s}, non comptée${s}.` : "";
  const bilan = d.achats.nombre + d.ventes.nombre > 0
    ? `${direSens(d.achats, "achat")}, ${direSens(d.ventes, "vente")}.`
    : `Aucun achat ni vente au prix du marché ${d.illisibles > 0 ? "dans les déclarations lues" : "déclaré"}.`;
  return bilan + partiel + manque;
}

/** Texte d'une source qui n'a pas répondu, ou qui ne couvre pas la valeur. */
function Silence({ source, nom }) {
  if (source.etat === "horsPerimetre") return <p className="text-micro text-slate-500">{nom} ne couvre que les sociétés cotées à Paris.</p>;
  return <p className="text-micro text-amber-300/90">{nom} n&apos;a pas répondu ({source.raison}). Ce n&apos;est pas une absence de signal.</p>;
}

function Signaux({ signaux, erreur }) {
  if (erreur) return <p className="mt-2 text-micro text-amber-300/90">{erreur}</p>;
  if (!signaux) return <p className="mt-2 text-micro text-slate-500">Lecture de l&apos;AMF et de la presse…</p>;
  const { dirigeants: d, ventesADecouvert: v, presse } = signaux;
  return (
    <div className="mt-3 grid gap-5 sm:grid-cols-2">
      <div>
        <h4 className="text-xs text-slate-300">Dirigeants, sur douze mois</h4>
        {d.etat !== "ok" ? <Silence source={d} nom="L'AMF" /> : (
          <>
            <p className="mt-1 text-xs text-slate-400">
              {direDirigeants(d)}
            </p>
            <ul className="mt-2 flex flex-col gap-1.5">
              {d.operations.slice(0, 4).map((o, i) => (
                <li key={`${o.lien}-${i}`} className="text-micro text-slate-400">
                  <a href={o.lien} target="_blank" rel="noreferrer" className="flex items-center hover:text-slate-200">
                    <span>
                      <span className="underline decoration-slate-700 underline-offset-2">{dateCourte(o.date)}, {direOperation(o)}</span> ({o.fonction})
                    </span>
                  </a>
                </li>
              ))}
            </ul>
            {d.autres > 0 && <p className="mt-1.5 text-micro text-slate-500">{d.autres} autre{d.autres > 1 ? "s" : ""} opération{d.autres > 1 ? "s" : ""} (actions gratuites, donations, échanges), sans valeur de signal.</p>}
          </>
        )}
      </div>
      <div>
        <h4 className="text-xs text-slate-300">Paris à la baisse</h4>
        <PositionsVendeuses donnees={v} />
      </div>
      <div className="sm:col-span-2">
        <h4 className="text-xs text-slate-300">Presse</h4>
        {presse.etat !== "ok" ? <Silence source={presse} nom="Le flux de Yahoo" /> : presse.articles.length === 0 ? (
          <p className="mt-1 text-xs text-slate-400">Aucun article récent ne nomme la société.</p>
        ) : (
          <ul className="mt-1 flex flex-col gap-1.5">
            {presse.articles.slice(0, 5).map((a) => (
              <li key={a.lien} className="flex gap-3 text-xs text-slate-400">
                <span className="w-14 shrink-0 font-data text-micro tabular-nums text-slate-500">{dateCourte(a.date)}</span>
                <a href={a.lien} target="_blank" rel="noreferrer" className="hover:text-slate-200">{a.titre} <ExternalLink size={10} className="inline text-slate-600" aria-hidden="true" /></a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function Synthese({ dossier, signaux }) {
  const [etat, setEtat] = useState({ statut: "repos" });
  const demander = async () => {
    setEtat({ statut: "attente" });
    try {
      const r = await redigerDossier({ symbole: dossier.titre.symbole, constats: constatsDe({ ...dossier, titre: { ...dossier.titre, secteur: secteurFr(dossier.titre.secteur) }, signaux }) });
      setEtat(r.disponible ? { statut: "pret", ...r } : { statut: "echec", message: "La synthèse n'est pas disponible pour le moment. Le dossier, lui, est complet." });
    } catch (e) {
      setEtat({ statut: "echec", message: e.message });
    }
  };
  if (etat.statut !== "pret") {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={demander} disabled={etat.statut === "attente"} className="btn-flash inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-200 hover:bg-slate-800 disabled:opacity-60">
          {etat.statut === "attente" ? <Loader2 size={13} className="animate-spin" aria-hidden="true" /> : <Sparkles size={13} aria-hidden="true" />}
          {etat.statut === "attente" ? "Rédaction en cours…" : "Résumer ce dossier avec une IA"}
        </button>
        {etat.statut === "echec" && <p role="status" className="text-micro text-amber-300/90">{etat.message}</p>}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3 text-sm text-slate-300">
      <Titre note={etat.retirees > 0 ? `${etat.retirees} phrase${etat.retirees > 1 ? "s" : ""} retirée${etat.retirees > 1 ? "s" : ""} : chiffre inconnu ou conseil` : "chiffres vérifiés"}>Synthèse rédigée par une IA</Titre>
      {etat.synthese && <p>{etat.synthese}</p>}
      {[["Ce qui se contredit", etat.tensions], ["À vérifier dans le prochain rapport", etat.aVerifier]].map(([titre, liste]) => liste.length > 0 && (
        <div key={titre}>
          <h4 className="text-xs text-slate-400">{titre}</h4>
          <ul className="mt-1 list-disc pl-4 text-xs">{liste.map((t) => <li key={t} className="mt-1">{t}</li>)}</ul>
        </div>
      ))}
    </div>
  );
}

export default function DossierValeur({ nom, dossier, essai, onClose, onOuvrirMarche }) {
  const { titre, notation, alertes, changements } = dossier;
  const [signaux, setSignaux] = useState(null);
  const [erreur, setErreur] = useState("");
  const { forts, faibles } = pointsSaillants(notation, 3, alertes);

  useEffect(() => {
    let annule = false;
    fetchSignaux(titre.symbole, titre.nom)
      .then((s) => !annule && setSignaux(s))
      .catch((e) => !annule && setErreur(e.message));
    return () => {
      annule = true;
    };
  }, [titre.symbole, titre.nom]);

  return (
    <Modal open onClose={onClose} showClose labelledBy="dossier-titre" panelClassName="w-full max-w-3xl max-h-[90dvh] overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl">
      <div className="flex flex-col gap-6 px-5 pb-5 sm:px-7 sm:pb-7">
        {/* Collé en haut : sans lui, la croix recouvre les chiffres qui défilent dessous. */}
        <header className="sticky top-0 z-[1] -mx-5 border-b border-slate-800 bg-slate-900 px-5 py-4 pr-14 sm:-mx-7 sm:px-7 sm:pr-16">
          <h2 id="dossier-titre" className="truncate font-display text-xl text-slate-50 sm:text-2xl">{nom ?? titre.nom}</h2>
          <p className="mt-1 text-xs text-slate-500">
            <span className="font-data">{titre.symbole}</span>
            {` · ${secteurFr(titre.secteur)}`}
            {dossier.horsUnivers ? " · comparée aux sociétés européennes, à l'instant" : ` · relevé du ${dateLongue(dossier.date)}`}
          </p>
        </header>

        {alertes.length > 0 && (
          <section>
            <Titre>Vigilances</Titre>
            <ul className="mt-2 flex flex-col gap-2">
              {alertes.map((a) => (
                <li key={a.cle} className="flex gap-2.5 text-sm text-slate-200">
                  <TriangleAlert size={15} className={`mt-0.5 shrink-0 ${a.gravite === 2 ? "etat-critique" : "etat-attention"}`} aria-label={a.gravite === 2 ? "Grave" : "À surveiller"} />
                  <span>{a.texte} {a.nouvelle && <PastilleEtat etat="attention" className="ml-1 align-middle">nouveau</PastilleEtat>}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {dossier.compareAu && (
          <section>
            <Titre note={`depuis le ${dateLongue(dossier.compareAu)}`}>Ce qui a changé</Titre>
            {changements.length === 0
              ? <p className="mt-2 text-xs text-slate-400">Aucune note n&apos;a bougé de façon notable.</p>
              : <ul className="mt-2 flex flex-col gap-1.5 text-xs text-slate-300">{changements.map((c) => <li key={c.famille}>{direChangement(c)}</li>)}</ul>}
          </section>
        )}

        <section className="grid gap-6 sm:grid-cols-2">
          <Points titre="Mieux que les autres" points={forts} />
          <Points titre="Moins bien que les autres" points={faibles} />
        </section>

        <section>
          <Titre note="50 = médiane, à droite = mieux">Les sept familles</Titre>
          <ul className="mt-1">{notation.map((f) => <Famille key={f.cle} famille={f} essai={essai} passe={notesPassees(dossier.historique, f.cle)} />)}</ul>
        </section>

        <section>
          <Titre>Signaux publics</Titre>
          <Signaux signaux={signaux} erreur={erreur} />
        </section>

        <section className="border-t border-slate-800 pt-5"><Synthese dossier={dossier} signaux={signaux} /></section>

        <footer>
          <Explication titre="D'où viennent ces chiffres">
            <p>Comptes, consensus et cours : Yahoo Finance. Dirigeants et positions vendeuses : AMF. Chaque mesure est classée parmi les sociétés du même secteur, ou de tout l&apos;univers pour Tendance et Stabilité.</p>
            <p>Une donnée absente est « non évaluable » : elle ne compte ni en bien ni en mal. Ici, {nombreFr(dossier.couverture * 100)} % des critères ont pu être évalués.</p>
            <p>Un classement décrit une société. Il ne dit pas si elle te convient, et ce n&apos;est pas un conseil en investissement.</p>
          </Explication>
          {onOuvrirMarche && (
            <button type="button" onClick={() => onOuvrirMarche(titre.symbole)} className="btn-flash mt-3 text-xs text-slate-400 underline decoration-slate-700 underline-offset-2 hover:text-slate-200">Ouvrir la fiche dans Marché</button>
          )}
        </footer>
      </div>
    </Modal>
  );
}
