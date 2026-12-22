import { useMemo, useState } from "react";
import { Wallet } from "lucide-react";
import { Card, CardLabel, CARD_THEMES } from "./ui";
import AssetLogo from "./AssetLogo";
import { computePeaAge, eur, eurSigne, pct, pctPlain } from "../lib/finance";
import { anneesAvecResultat, apresImpot, resultatsDeLAnnee, totalResultats } from "../lib/resultatLignes";

const estNul = (n) => Math.abs(n) < 0.005;

/** Vert, rouge, ou neutre quand le montant s'arrondit à zéro centime. */
const ton = (n) => (estNul(n) ? "text-slate-500" : n > 0 ? "text-emerald-400" : "text-rose-400");

/**
 * Montant de détail, en neutre : la couleur est réservée au résultat net, sinon
 * quatre colonnes vertes et rouges se disputent le regard.
 */
const Montant = ({ valeur }) => <span className="ghost-blur text-slate-300">{eurSigne(valeur)}</span>;

/** Dans une colonne, un tiret plutôt qu'une pile de « 0,00 € ». */
const Detail = ({ valeur }) => (estNul(valeur) ? <span className="text-slate-500">—</span> : <Montant valeur={valeur} />);

function ResultatNet({ valeur, rendementPct }) {
  return (
    <>
      <span className={`ghost-blur text-base font-semibold ${ton(valeur)}`}>{eurSigne(valeur)}</span>
      <div className={`text-micro ${ton(valeur)}`}>{rendementPct == null ? "—" : pct(rendementPct)}</div>
    </>
  );
}

const aGainsEtPertes = (ligne) => ligne.gainsRealises > 0 && ligne.pertesRealisees < 0;

/**
 * Un réalisé net peut cacher une perte : quand une ligne a connu des ventes
 * gagnantes ET perdantes, les deux montants sont donnés sous le net.
 */
function GainsEtPertes({ ligne, className = "" }) {
  if (!aGainsEtPertes(ligne)) return null;
  return (
    <span className={`flex flex-col text-micro text-slate-500 ${className}`}>
      <span>gains <Montant valeur={ligne.gainsRealises} /></span>
      <span>pertes <Montant valeur={ligne.pertesRealisees} /></span>
    </span>
  );
}

/**
 * Réalisé, latent et dividendes sous le nom de la ligne, quand les colonnes ne
 * tiennent pas. Un réalisé nul reste affiché si des gains et des pertes s'y
 * annulent (`children`) : ces ventes disparaîtraient sinon du petit écran.
 */
function DetailCompact({ realise, latent, dividendes, children }) {
  const parts = [["Réalisé", realise], ["Latent", latent], ["Dividendes", dividendes]].filter(
    ([libelle, v]) => !estNul(v) || (libelle === "Réalisé" && children)
  );
  return (
    <div className="lg:hidden mt-1 flex flex-col gap-0.5 text-micro font-normal text-slate-500">
      {parts.map(([libelle, valeur]) => (
        <span key={libelle} className="font-data tabular-nums">
          {libelle} <Detail valeur={valeur} />
          {libelle === "Réalisé" && children}
        </span>
      ))}
    </div>
  );
}

/**
 * Résultat net de chaque ligne, en euros — ce qu'elle a rapporté en tout.
 *
 * Remplace « Contribution à la performance par ligne », qui ne montrait que le
 * latent : une ligne allégée avec un gros gain y paraissait médiocre, et une
 * ligne soldée en perte n'y apparaissait plus du tout.
 *
 * Ne dépend d'aucun historique de relevés : la carte est là dès la première
 * ligne, contrairement aux indicateurs qui l'entourent.
 *
 * Deux lectures de plus, sur demande : une année seule (ce qui a été encaissé
 * cette année-là) et le résultat après impôt.
 */
export default function ResultatParLigne({ lignes: toutes, bourse = {} }) {
  const { operations, positions, noms, envelope = "PEA", peaOuverture } = bourse;
  const [annee, setAnnee] = useState(null); // null = depuis le début
  const [net, setNet] = useState(false);

  const annees = useMemo(() => anneesAvecResultat(operations), [operations]);
  // L'année choisie peut disparaître avec l'opération qui la portait.
  const anneeVue = annees.includes(annee) ? annee : null;
  const brutes = useMemo(
    () => (anneeVue ? resultatsDeLAnnee(operations, positions, noms, anneeVue) : toutes),
    [anneeVue, operations, positions, noms, toutes]
  );
  const agePea = computePeaAge(peaOuverture);
  const fisc = apresImpot(brutes, { enveloppe: envelope, dureeAnnees: envelope === "PEA" ? agePea?.years ?? 0 : 0 });
  const lignes = net ? fisc.lignes : brutes;

  if (toutes.length === 0) return null;

  // Du meilleur au moins bon dans chaque groupe. Sans le titre du second, la
  // liste descendait jusqu'à la pire ligne puis repartait à la hausse : le tri
  // semblait cassé.
  const triees = [...lignes].sort((a, b) => b.netResult - a.netResult);
  const groupes = [
    { titre: "En portefeuille", lignes: triees.filter((l) => l.statut === "en_position") },
    { titre: "Plus en portefeuille", lignes: triees.filter((l) => l.statut !== "en_position") },
  ].filter((g) => g.lignes.length > 0);
  const avecTitres = groupes.some((g) => g.titre === "Plus en portefeuille");
  const total = totalResultats(lignes);
  const bouton = (actif) =>
    `btn-flash rounded-lg border px-2.5 py-1 text-xs font-medium ${
      actif ? "border-violet-400/50 bg-violet-500/15 text-violet-200" : "border-slate-700 text-slate-400 hover:text-slate-200"
    }`;

  return (
    <Card accent={CARD_THEMES.violet}>
      <CardLabel icon={Wallet}>Résultat net par ligne</CardLabel>
      <p className="text-xs text-slate-400 mb-2">
        {anneeVue
          ? `Ventes et dividendes encaissés en ${anneeVue}, sans le latent, `
          : "Réalisé (plus et moins-values des ventes) + latent + dividendes, "}
        {net ? "après impôt." : "avant impôt."}
      </p>
      <div className="flex flex-wrap items-center gap-1.5 mb-2">
        {annees.length > 0 && (
          <div role="group" aria-label="Période du résultat" className="flex flex-wrap gap-1.5">
            {[null, ...annees].map((a) => (
              <button key={a ?? "tout"} type="button" aria-pressed={anneeVue === a} onClick={() => setAnnee(a)} className={bouton(anneeVue === a)}>
                {a ?? "Depuis le début"}
              </button>
            ))}
          </div>
        )}
        <button type="button" aria-pressed={net} onClick={() => setNet((n) => !n)} className={`${bouton(net)} sm:ml-auto`}>
          Après impôt
        </button>
      </div>
      {net && (
        <p className="text-micro text-slate-400 mb-2">
          {fisc.regime ? (
            <>
              Impôt estimé : <span className="ghost-blur text-slate-200">{eur(fisc.impot, 2)}</span> ({pctPlain(fisc.tauxPct, 1)} du
              gain total). {fisc.regime}.{" "}
              {envelope === "PEA" && "Dans un PEA, il n'est dû que si tu retires l'argent. "}
              {envelope === "PEA" && !agePea && "Date d'ouverture inconnue : moins de 5 ans supposés. "}
              Chaque ligne en porte sa part ; une ligne en perte l&apos;allège.
            </>
          ) : (
            "Pas de gain au total : aucun impôt."
          )}
        </p>
      )}
      <div className="overflow-x-auto">
        <table aria-label="Résultat net par ligne" className="table-donnees text-sm mt-1">
          <thead>
            <tr className="text-left">
              <th scope="col">Ligne</th>
              <th scope="col" className="col-nombre hidden lg:table-cell">Réalisé</th>
              {!anneeVue && <th scope="col" className="col-nombre hidden lg:table-cell">Latent</th>}
              <th scope="col" className="col-nombre hidden lg:table-cell">Dividendes</th>
              <th scope="col" className="col-nombre">Résultat net</th>
            </tr>
          </thead>
          {groupes.map((g) => (
            <tbody key={g.titre}>
              {avecTitres && (
                <tr>
                  <th scope="rowgroup" colSpan={5} className="text-xs font-medium text-slate-400">{g.titre}</th>
                </tr>
              )}
              {g.lignes.map((l) => (
                <tr key={l.key}>
                  {/* w-full + max-w-0 : la colonne du nom prend la place restante et
                      se tronque, au lieu de pousser les montants hors de la carte. */}
                  <th scope="row" className="w-full xl:w-1/2 max-w-0 font-normal">
                    <div className="flex items-center gap-2 min-w-0">
                      <span aria-hidden="true" className="shrink-0"><AssetLogo ticker={l.label} size="xs" /></span>
                      <div className="min-w-0">
                        <div className="font-data font-medium text-slate-200">{l.label}</div>
                        {l.nom && l.nom !== l.label && (
                          <div className="text-micro text-slate-500 truncate">{l.nom}</div>
                        )}
                      </div>
                    </div>
                    <DetailCompact realise={l.realizedPV} latent={l.latentPV} dividendes={l.dividendsTotal}>
                      {aGainsEtPertes(l) && <GainsEtPertes ligne={l} className="pl-3" />}
                    </DetailCompact>
                  </th>
                  <td className="col-nombre hidden lg:table-cell">
                    <Detail valeur={l.realizedPV} />
                    <GainsEtPertes ligne={l} />
                  </td>
                  {!anneeVue && <td className="col-nombre hidden lg:table-cell"><Detail valeur={l.latentPV} /></td>}
                  <td className="col-nombre hidden lg:table-cell"><Detail valeur={l.dividendsTotal} /></td>
                  <td className="col-nombre"><ResultatNet valeur={l.netResult} rendementPct={l.rendementPct} /></td>
                </tr>
              ))}
            </tbody>
          ))}
          <tfoot>
            <tr>
              <th scope="row">
                Total
                <DetailCompact realise={total.realise} latent={total.latent} dividendes={total.dividendes} />
              </th>
              <td className="col-nombre hidden lg:table-cell"><Detail valeur={total.realise} /></td>
              {!anneeVue && <td className="col-nombre hidden lg:table-cell"><Detail valeur={total.latent} /></td>}
              <td className="col-nombre hidden lg:table-cell"><Detail valeur={total.dividendes} /></td>
              <td className="col-nombre"><ResultatNet valeur={total.net} rendementPct={total.rendementPct} /></td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="text-micro text-slate-500 mt-3">
        Frais déjà compris : ceux d&apos;achat dans le prix de revient, ceux de vente dans le réalisé. Le pourcentage se
        rapporte à tout le capital engagé sur la ligne, titres vendus compris.
      </p>
    </Card>
  );
}
