import { todayIso } from "./finance";
import { publicationsDe, clePublication } from "./publications";

/**
 * Fil d'actualité d'une société : ce qu'elle a annoncé, dans l'ordre.
 *
 * POURQUOI UNE MÉMOIRE, ALORS QUE LE CALENDRIER A DÉJÀ CES ÉVÉNEMENTS
 *
 * Le calendrier montre une fenêtre : info-financiere.gouv.fr n'y remonte que
 * 120 jours de dépôts, Yahoo la dernière date de chaque sorte. Ce qui sort de
 * la fenêtre disparaît. Le fil, lui, garde tout ce qui a été vu au moins une
 * fois — dans le calendrier comme dans la fiche — et s'allonge d'une visite
 * à l'autre. On y relit l'histoire de l'entreprise d'un seul coup d'œil.
 *
 * CE QUI Y ENTRE
 *
 * Des faits : un événement passé (ou du jour) que la source tient pour
 * acquis. Une date à venir n'a rien à raconter, et une date de résultats
 * ESTIMÉE par Yahoo n'est pas un fait, même une fois passée.
 *
 * On n'efface jamais rien d'office : c'est une archive. Rien ne part non plus
 * vers un serveur — la clé vit dans le navigateur, avec le reste.
 *
 * Forme : `{ "VU.PA": [entrée, …] }`, chaque liste du plus récent au plus
 * ancien.
 */

const DATE_ISO = /^\d{4}-\d{2}-\d{2}$/;

const enCapitales = (ticker) => String(ticker || "").trim().toUpperCase();

/**
 * Clé d'une annonce : même titre, même type, même jour. C'est l'identité que
 * le serveur utilise déjà pour fusionner ses sources (`fusion.js`).
 */
export function cleEvenement(e) {
  return `${enCapitales(e?.ticker)}|${e?.type || ""}|${e?.date || ""}`;
}

/** Ce qu'on garde d'un événement du calendrier : de quoi le relire, rien de plus. */
function entreeDe(e) {
  return {
    ticker: enCapitales(e.ticker),
    date: e.date,
    type: e.type || "Communication",
    label: e.label || e.type || "Annonce",
    name: e.name || null,
    fournisseur: e.fournisseur || null,
    lien: e.lien || null,
  };
}

/** Fusion d'une entrée gardée et d'une nouvelle lecture du même événement. */
function fusionner(ancienne, nouvelle) {
  return {
    ...ancienne,
    ...nouvelle,
    // Un lien vers le document ne se perd pas parce qu'une autre source, le
    // même jour, n'en portait pas.
    lien: nouvelle.lien || ancienne.lien || null,
    name: nouvelle.name || ancienne.name || null,
    fournisseur: nouvelle.fournisseur || ancienne.fournisseur || null,
  };
}

const memesEntrees = (a, b) =>
  a.date === b.date &&
  a.type === b.type &&
  a.label === b.label &&
  a.name === b.name &&
  a.fournisseur === b.fournisseur &&
  a.lien === b.lien;

const plusRecentDabord = (a, b) => (a.date === b.date ? 0 : a.date > b.date ? -1 : 1);

/**
 * Verse dans la mémoire les événements passés d'une lecture du calendrier.
 *
 * Rend la MÊME référence quand rien n'a changé : l'appelant écrit alors pour
 * rien, et une écriture synchronisée a un coût.
 */
export function memoriserEvenements(memoire, evenements = [], aujourdhui = todayIso()) {
  const base = memoire && typeof memoire === "object" ? memoire : {};
  let resultat = base;

  for (const e of evenements || []) {
    if (!e || !enCapitales(e.ticker) || !DATE_ISO.test(e.date || "")) continue;
    if (e.date > aujourdhui || e.statut === "estime") continue;

    const entree = entreeDe(e);
    const ticker = entree.ticker;
    const liste = Array.isArray(resultat[ticker]) ? resultat[ticker] : [];
    const cle = cleEvenement(entree);
    const index = liste.findIndex((x) => cleEvenement(x) === cle);

    let nouvelleListe;
    if (index === -1) {
      nouvelleListe = [...liste, entree].sort(plusRecentDabord);
    } else {
      const fusionnee = fusionner(liste[index], entree);
      if (memesEntrees(fusionnee, liste[index])) continue;
      nouvelleListe = liste.map((x, i) => (i === index ? fusionnee : x));
    }
    resultat = { ...resultat, [ticker]: nouvelleListe };
  }
  return resultat;
}

/**
 * Le fil d'une société : ses annonces gardées, chacune avec le résumé qui en
 * a été fait s'il existe, plus les résumés faits sur un texte collé, à leur
 * date. Du plus récent au plus ancien.
 *
 * Un résumé se rattache à l'annonce par le LIEN du document : c'est la seule
 * identité commune. Sa date à lui est celle où il a été produit, pas celle du
 * communiqué.
 */
export function filDe(memoire, publications = [], ticker) {
  const t = enCapitales(ticker);
  const gardees = Array.isArray(memoire?.[t]) ? memoire[t] : [];
  const resumes = publicationsDe(publications, t);
  const utilises = new Set();

  const resumeDe = (lien) => {
    if (!lien) return null;
    const cle = clePublication(t, lien);
    const p = resumes.find((r) => r.lien === lien || r.cle === cle);
    if (p) utilises.add(p);
    return p || null;
  };

  const annonces = gardees.map((e) => ({
    ...e,
    cle: cleEvenement(e),
    publication: resumeDe(e.lien),
    resumeSeul: false,
  }));

  const orphelins = resumes
    .filter((p) => !utilises.has(p) && DATE_ISO.test(p.date || ""))
    .map((p) => ({
      ticker: t,
      date: p.date,
      type: "Communication",
      label: "Publication résumée",
      name: p.nom || null,
      fournisseur: null,
      lien: p.lien || null,
      cle: `résumé|${p.id || p.cle}`,
      publication: p,
      resumeSeul: true,
    }));

  return [...annonces, ...orphelins].sort(plusRecentDabord);
}

/** Fil de toutes les lignes détenues, du plus récent au plus ancien. Une fiche sans annonce n'y apparaît pas. */
export function filDesLignes(memoire, lignes = []) {
  const vus = new Set();
  return lignes
    .flatMap(({ ticker, name }) => {
      const t = enCapitales(ticker);
      if (vus.has(t) || !Array.isArray(memoire?.[t])) return [];
      vus.add(t);
      return memoire[t].map((e) => ({ ...e, societe: name || e.name || t, cle: cleEvenement(e) }));
    })
    .sort(plusRecentDabord);
}
