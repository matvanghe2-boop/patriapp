/**
 * Les deux fichiers publiés par la collecte hebdomadaire.
 *
 * `instantane.json` : les mesures de tout l'univers, en colonnes comme les
 * instantanés du screener (`universSnapshot.js` explique pourquoi). Publier
 * TOUT l'univers est aussi un choix de confidentialité : le dépôt est public,
 * et une liste réduite aux lignes détenues les révélerait.
 *
 * `historique.json` : les notes de famille de chaque relevé, deux chiffres par
 * note. Les huit derniers relevés sont gardés, puis un par mois pendant trois
 * ans : assez pour une courbe, sans faire grossir le dépôt sans fin.
 */

import { CLES_CRITERES, FAMILLES } from "./catalogue.js";

export const VERSION_ANALYSE = 1;
const TEXTE = ["symbole", "nom"];
const DICO = ["secteur", "industrie", "pays", "devise"];

/** Quatre chiffres significatifs : assez pour un rang, et bien plus compact. */
const reduire = (v) => (Number.isFinite(v) ? Number(v.toPrecision(4)) : null);

/**
 * @param {Array<{symbole, nom, secteur, industrie, pays, devise, verse, mesures}>} titres
 */
export function encoderAnalyse(titres, meta = {}) {
  const colonnes = {};
  const dico = {};
  for (const cle of TEXTE) colonnes[cle] = titres.map((t) => t[cle] ?? null);
  for (const cle of DICO) {
    dico[cle] = [...new Set(titres.map((t) => t[cle]).filter(Boolean))].sort();
    colonnes[cle] = titres.map((t) => dico[cle].indexOf(t[cle]));
  }
  colonnes.verse = titres.map((t) => (t.verse ? 1 : 0));
  const mesures = Object.fromEntries(CLES_CRITERES.map((cle) => [cle, titres.map((t) => reduire(t.mesures?.[cle]))]));
  return { version: VERSION_ANALYSE, ...meta, nbTitres: titres.length, dico, colonnes, mesures };
}

/** `[]` pour un fichier absent ou d'une autre version : l'écran dit alors qu'il n'a rien. */
export function decoderAnalyse(corps) {
  if (corps?.version !== VERSION_ANALYSE || !corps.colonnes?.symbole) return [];
  return corps.colonnes.symbole.map((symbole, i) => ({
    symbole,
    nom: corps.colonnes.nom[i],
    ...Object.fromEntries(DICO.map((cle) => [cle, corps.dico[cle][corps.colonnes[cle][i]] ?? null])),
    verse: corps.colonnes.verse[i] === 1,
    // Un critère ajouté depuis ce relevé manque du fichier : non évaluable, pas une erreur.
    mesures: Object.fromEntries(CLES_CRITERES.map((cle) => [cle, corps.mesures[cle]?.[i] ?? null])),
  }));
}

// ─── Historique ──────────────────────────────────────────────────────────────

const RELEVES_RECENTS = 8;
const MOIS_GARDES = 36;
const ABSENTE = "--";

/** Une note par famille, dans l'ordre du catalogue : « 7204--558130 ». 99 est le plafond. */
const coderNotes = (notes) =>
  notes.map((n) => (n == null ? ABSENTE : String(Math.min(99, Math.max(0, Math.round(n)))).padStart(2, "0"))).join("");

const lireNotes = (code, familles) =>
  Object.fromEntries(familles.map((f, i) => {
    const brut = code.slice(i * 2, i * 2 + 2);
    return [f, brut === ABSENTE || brut === "" ? null : Number(brut)];
  }));

/** Dates à garder : les huit dernières, puis la dernière de chaque mois. */
export function relevesAGarder(dates) {
  const triees = [...new Set(dates)].sort();
  const recentes = triees.slice(-RELEVES_RECENTS);
  const parMois = new Map(triees.slice(0, -RELEVES_RECENTS).map((d) => [d.slice(0, 7), d]));
  return [...[...parMois.values()].slice(-MOIS_GARDES), ...recentes];
}

/**
 * Ajoute un relevé. Relancer la collecte le même jour remplace le relevé du
 * jour au lieu d'en créer un second.
 * @param {Map<string, Array<{cle, note}>>} notations  symbole → notation
 */
export function ajouterReleve(historique, date, notations) {
  const familles = FAMILLES.map((f) => f.cle);
  // Familles changées : l'ancien historique ne se lit plus avec les nouvelles.
  const compatible = historique?.version === VERSION_ANALYSE && historique.familles?.join() === familles.join();
  const releves = { ...(compatible ? historique.releves : {}) };
  releves[date] = Object.fromEntries(
    [...notations].map(([symbole, notation]) => [symbole, coderNotes(familles.map((cle) => notation.find((f) => f.cle === cle)?.note ?? null))])
  );
  const gardes = relevesAGarder(Object.keys(releves));
  return { version: VERSION_ANALYSE, familles, releves: Object.fromEntries(gardes.map((d) => [d, releves[d]])) };
}

/** Notes passées d'une valeur, de la plus ancienne à la plus récente. */
export function historiqueDe(historique, symbole) {
  if (historique?.version !== VERSION_ANALYSE) return [];
  return Object.keys(historique.releves)
    .sort()
    .filter((date) => historique.releves[date][symbole])
    .map((date) => ({ date, notes: lireNotes(historique.releves[date][symbole], historique.familles) }));
}

// ─── Garde-fous de la collecte ───────────────────────────────────────────────

/**
 * Ce relevé peut-il remplacer le précédent ? Rend la raison du refus, ou `null`.
 *
 * La source se dégrade sans prévenir. En décembre 2026, Yahoo a vidé trois
 * séries de comptes : aucune erreur, juste des critères qui disparaissent. La
 * couverture est donc contrôlée au même titre que le nombre de titres, et un
 * relevé amputé fait échouer la tâche au lieu de s'installer.
 */
export function refusDeReleve({ demandes, retenus, couverture, precedents = 0 }) {
  const pct = (v) => `${Math.round(v * 100)} %`;
  if (!demandes || retenus / demandes < 0.8) return `seulement ${retenus} valeurs lues sur ${demandes}`;
  if (precedents && retenus / precedents < 0.9) return `${retenus} valeurs, contre ${precedents} au relevé précédent`;
  if (couverture < 0.75) return `critères évaluables à ${pct(couverture)}, sous les 75 % attendus`;
  return null;
}

/**
 * Relevé de comparaison du mois : gardé entre une et cinq semaines, pour que
 * « ce qui a changé » porte sur assez de temps pour vouloir dire quelque chose.
 */
export function choisirPrecedent(precedent, actuel, aujourdhui) {
  const age = (r) => (r?.genereLe ? (new Date(aujourdhui) - new Date(r.genereLe)) / 86_400_000 : Infinity);
  if (!actuel?.genereLe || age(actuel) < 1) return precedent ?? null;
  return age(precedent) > 35 ? actuel : precedent;
}
