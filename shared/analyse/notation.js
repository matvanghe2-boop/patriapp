/**
 * Notation : situer chaque mesure parmi des sociétés comparables.
 *
 * Le rang va de 0 à 100 et se lit toujours dans le même sens : 100 est le plus
 * favorable, que le critère se veuille haut (marge) ou bas (dette). La note
 * d'une famille est la moyenne simple des rangs de ses critères. Aucun poids :
 * choisir des poids sans les avoir éprouvés reviendrait à décider du résultat.
 *
 * Une mesure absente ne vaut ni 0 ni 50 : elle sort de la moyenne et fait
 * baisser la couverture, affichée à côté de la note. Sous la moitié des
 * critères applicables, la famille n'est pas notée.
 *
 * Module pur : aucune requête, aucune dépendance React.
 */

import { CRITERES, FAMILLES, criteresDe, estApplicable } from "./catalogue.js";

/** En dessous, un rang de secteur mesure surtout le hasard : on compare à tout l'univers. */
export const EFFECTIF_MIN_SECTEUR = 12;
export const COUVERTURE_MIN = 0.5;
export const CRITERES_MIN = 2;

/** Critères sans objet pour une société qui ne verse pas de dividende. */
const LIES_AU_DIVIDENDE = new Set(["rendementPct", "payoutPct", "couvertureDividende", "croissanceDividendePct"]);

const croissant = (a, b) => a - b;

/**
 * Distributions triées de chaque critère, pour l'univers et par secteur.
 * @param {Array<{secteur: string|null, mesures: object}>} titres
 */
export function construireReference(titres = []) {
  const reference = {};
  for (const critere of CRITERES) {
    const univers = [];
    const secteurs = {};
    for (const t of titres) {
      const v = t.mesures?.[critere.cle];
      if (!Number.isFinite(v) || !estApplicable(critere, t.secteur)) continue;
      univers.push(v);
      if (t.secteur) (secteurs[t.secteur] ??= []).push(v);
    }
    univers.sort(croissant);
    for (const s of Object.values(secteurs)) s.sort(croissant);
    reference[critere.cle] = { univers, secteurs };
  }
  return reference;
}

/** Valeur au quantile `q` d'une liste triée. */
export function quantile(triee, q) {
  if (!triee?.length) return null;
  const position = (triee.length - 1) * q;
  const bas = Math.floor(position);
  const reste = position - bas;
  return triee[bas] + (triee[Math.min(bas + 1, triee.length - 1)] - triee[bas]) * reste;
}

/**
 * Part des valeurs dépassées, les ex æquo comptant pour moitié (0 à 100).
 * Exactement la médiane vaut 50 : sur une échelle courte (Piotroski, de 0 à 9),
 * la foule des ex æquo la tirait loin du milieu.
 */
export function rangDans(triee, valeur) {
  if (!triee?.length || !Number.isFinite(valeur)) return null;
  if (valeur === quantile(triee, 0.5)) return 50;
  let dessous = 0;
  let egaux = 0;
  for (const v of triee) {
    if (v < valeur) dessous++;
    else if (v === valeur) egaux++;
    else break;
  }
  return ((dessous + egaux / 2) / triee.length) * 100;
}

/** Les comparables retenus pour un critère : le secteur s'il est assez fourni. */
function comparables(critere, secteur, reference) {
  const r = reference?.[critere.cle];
  const duSecteur = r?.secteurs?.[secteur];
  if (critere.groupe !== "univers" && duSecteur?.length >= EFFECTIF_MIN_SECTEUR) return { groupe: "secteur", valeurs: duSecteur };
  return { groupe: "univers", valeurs: r?.univers ?? [] };
}

function noterCritere(critere, titre, reference) {
  const base = { cle: critere.cle, valeur: null, rang: null, mediane: null, groupe: null, effectif: 0 };
  const sansDividende = titre.verse === false && LIES_AU_DIVIDENDE.has(critere.cle);
  if (sansDividende || !estApplicable(critere, titre.secteur)) return { ...base, etat: "sansObjet" };

  const { groupe, valeurs } = comparables(critere, titre.secteur, reference);
  const situe = { groupe, effectif: valeurs.length, mediane: quantile(valeurs, 0.5) };
  const valeur = titre.mesures?.[critere.cle];
  if (!Number.isFinite(valeur)) return { ...base, ...situe, etat: "nonEvaluable" };

  const position = rangDans(valeurs, valeur);
  if (position == null) return { ...base, valeur, etat: "nonEvaluable" };
  return { ...base, ...situe, valeur, rang: critere.sens === "haut" ? position : 100 - position, etat: "evalue" };
}

/**
 * Note d'une valeur, famille par famille.
 * @param {{secteur: string|null, verse?: boolean, mesures: object}} titre
 * @returns {Array<{cle, note: number|null, etat: "notee"|"insuffisante"|"sansObjet", evalues, applicables, criteres}>}
 */
export function noterTitre(titre, reference) {
  return FAMILLES.map((famille) => {
    const criteres = criteresDe(famille.cle).map((c) => noterCritere(c, titre, reference));
    const applicables = criteres.filter((c) => c.etat !== "sansObjet");
    const evalues = applicables.filter((c) => c.etat === "evalue");
    const commun = { cle: famille.cle, criteres, applicables: applicables.length, evalues: evalues.length };

    if (applicables.length < CRITERES_MIN) return { ...commun, note: null, etat: "sansObjet" };
    if (evalues.length < CRITERES_MIN || evalues.length / applicables.length < COUVERTURE_MIN) {
      return { ...commun, note: null, etat: "insuffisante" };
    }
    return { ...commun, note: evalues.reduce((s, c) => s + c.rang, 0) / evalues.length, etat: "notee" };
  });
}

/** Part des critères applicables réellement évalués, toutes familles réunies (0 à 1). */
export function couverture(notation = []) {
  const applicables = notation.reduce((s, f) => s + f.applicables, 0);
  return applicables ? notation.reduce((s, f) => s + f.evalues, 0) / applicables : 0;
}

/** Lecture d'une note : la place parmi les comparables, jamais un avis. */
export function lireNote(note) {
  if (note == null) return { ton: "neutre", libelle: "non notée" };
  if (note >= 70) return { ton: "favorable", libelle: "au-dessus des comparables" };
  if (note >= 40) return { ton: "neutre", libelle: "dans la moyenne" };
  return { ton: "defavorable", libelle: "en dessous des comparables" };
}
