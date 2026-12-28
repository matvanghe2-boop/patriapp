/**
 * La rédaction par un modèle de langage, et ce qu'on lui refuse.
 *
 * Le modèle ne calcule rien et ne juge rien : il relie des constats déjà
 * écrits par le code. Deux contrôles passent ensuite sur chaque phrase. Un
 * nombre qui ne figure pas dans les constats fait tomber la phrase ; un conseil
 * d'achat ou de vente aussi. Ce qui reste est donc vérifié, et l'écran dit
 * combien de phrases ont été retirées.
 *
 * Seules des données publiques de la société partent : `constatsDe` ne reçoit
 * pas la position, et n'a donc rien de personnel à laisser passer.
 */

import { critereParCle, familleParCle } from "./catalogue.js";
import { direChangement, direRang, pointsSaillants } from "./diagnostic.js";
import { formaterMesure, nombreFr } from "./format.js";
import { lireNote } from "./notation.js";

export const MAX_CONSTATS = 60;
export const MAX_CONSTAT = 320;

/** Constats transmis au modèle : une phrase chacun, chiffres déjà mis en forme. */
export function constatsDe({ titre, notation, alertes = [], changements = [], signaux = null }) {
  const l = [`Société : ${titre.nom}. Secteur : ${titre.secteur ?? "inconnu"}.`];
  for (const f of notation) {
    const nom = familleParCle(f.cle).libelle;
    l.push(f.note == null ? `${nom} : non notée.` : `${nom} : ${nombreFr(f.note)} sur 100, ${lireNote(f.note).libelle}.`);
  }
  const { forts, faibles } = pointsSaillants(notation, 5, alertes);
  for (const [genre, liste] of [["Point fort", forts], ["Point faible", faibles]]) {
    for (const p of liste) {
      const c = critereParCle(p.cle);
      l.push(`${genre} : ${c.libelle} ${formaterMesure(c, p.valeur)}, médiane des comparables ${formaterMesure(c, p.mediane)}, ${direRang(p.rang)}.`);
    }
  }
  for (const v of alertes) l.push(`Vigilance : ${v.texte}`);
  for (const c of changements) l.push(`Évolution récente : ${direChangement(c)}`);
  const d = signaux?.dirigeants;
  // Rien de lisible n'est pas « 0 achat » : le modèle en tirerait une conclusion.
  if (d?.etat === "ok" && !(d.lues === 0 && d.illisibles > 0)) {
    const manque = d.illisibles > 0 ? ` ${d.illisibles} déclarations n'ont pas pu être lues.` : "";
    l.push(`Dirigeants, douze derniers mois : ${d.achats.nombre} achats et ${d.ventes.nombre} ventes déclarés au prix du marché.${manque}`);
  }
  const v = signaux?.ventesADecouvert;
  if (v?.etat === "ok") l.push(`Positions vendeuses publiées : ${nombreFr(v.totalPct, 2)} % du capital, par ${v.positions.length} fonds.`);
  return l.slice(0, MAX_CONSTATS).map((s) => s.slice(0, MAX_CONSTAT));
}

export const PROMPT_DOSSIER = `Tu rédiges la synthèse d'un dossier d'analyse boursière, en français, pour un particulier.
On te donne des constats déjà calculés. Ton travail est de les relier : ce qui se contredit, ce qui s'explique, ce qui mérite d'être vérifié.

Règles :
- N'utilise que les constats fournis. Aucun autre fait, aucun souvenir sur la société.
- Recopie les chiffres tels quels, signe compris, jamais en lettres. N'en calcule aucun, n'en arrondis aucun.
- Ne dis jamais d'acheter, de vendre, de conserver, de renforcer ou d'alléger. Ne donne ni objectif de cours, ni avis sur l'opportunité.
- Parle de la société, jamais au lecteur : ni « tu », ni « vous », ni « il faut ».
- Une note situe la société parmi ses comparables. Elle ne prédit pas le cours.
- Phrases courtes, mots simples, pas de superlatif.

Réponds par un objet JSON, sans rien autour :
{"synthese": "3 à 5 phrases", "tensions": ["constat qui en contredit un autre", "..."], "aVerifier": ["question concrète à se poser dans le prochain rapport", "..."]}
Trois éléments au plus par liste.`;

/**
 * Formes qui conseillent. Le nom « achats » (des dirigeants) reste permis.
 * `L` remplace `\w`, qui s'arrête aux lettres accentuées : « sous-évaluée »
 * passait au travers.
 */
const L = "[a-zà-ÿ]";
/** « Gardez », « prenez » : tout impératif au pluriel. */
const IMPERATIF = `(?!(?:chez|assez|nez|rez|suez)(?!${L}))${L}{2,}ez`;
const CONSEIL = new RegExp(
  `(?<!${L})(?:${[
    IMPERATIF,
    "(?:il )?(?:faut|faudra|faudrait)", "mieux vau(?:t|drait)|vau(?:t|drait) mieux", "il est temps", "il convien(?:t|drait)",
    "ach[eè]t(?:er|e|es|ons)", "acqu[ée]rir", "(?:re)?vend(?:re|ons|s|es)", "conserver", "garder", "d[ée]tenir", "renforcer", "all[ée]ger", "all[eè]ge", "accumuler",
    "c[ée]der", "liquider", "sortir d(?:e|u|es)?", `d[ée]lest${L}*`, "miser|parier", "(?:prendre|prenons|prends) position", "se positionner",
    "investir", "à (?:l['’]achat|la vente)", "objectif de cours", "point d['’]entr[ée]e", `opportunit[ée]${L}*`, `recommand${L}*|conseill${L}*`,
    "à (?:suivre|éviter|privilégier|fuir|saisir)", "bon moment", "bonne affaire", `attracti[fv]${L}*|attrayant${L}*`,
    "potentiel (?:de hausse|haussier)", "devrai(?:t|ent) (?:monter|grimper|progresser|rebondir|remonter|baisser|chuter|reculer)", `(?:sous|sur)[- ]?[ée]valu${L}*`, "prendre (?:ses|tes|vos|des) b[ée]n[ée]fices",
  ].join("|")})(?!${L})`,
  "i"
);
export const estConseil = (phrase) => CONSEIL.test(phrase);

/**
 * Une liste de verbes a toujours un trou. La synthèse décrit une société : une
 * phrase qui s'adresse au lecteur (« tes », « vos ») n'a donc rien à y faire,
 * quel que soit son verbe. Une phrase juste retirée à tort coûte moins qu'un
 * conseil laissé.
 */
const AU_LECTEUR = new RegExp(`(?<!${L})(?:tu|te|toi|ton|ta|tes|vous|votre|vos)(?!${L})`, "i");
export const parleAuLecteur = (phrase) => AU_LECTEUR.test(phrase);

/**
 * Nombres d'un texte, en clé comparable : « 1 234,50 » et « 1234.5 » sont les
 * mêmes, « −23 » et « 23 » non. Un tiret collé à un mot ou à un nombre
 * (« 2024-2025 ») n'est pas un signe.
 */
export function nombresDe(texte) {
  return [...String(texte ?? "").matchAll(/((?<![\p{L}\d])[-−])?(\d+(?:[ \u00a0\u202f]\d{3})*(?:[.,]\d+)?)/gu)]
    .map(([, moins, n]) => String((moins ? -1 : 1) * Number(n.replace(/[ \u00a0\u202f]/g, "").replace(",", "."))));
}

/** Nombres écrits en lettres, et rapports (« doublé », « la moitié ») : le contrôle des chiffres ne les verrait pas. */
const EN_LETTRES = new RegExp(
  `(?<!${L})(?:quatre|cinq|six|sept|huit|neuf|dix|onze|douze|treize|quatorze|quinze|seize|vingts?|trente|quarante|cinquante|soixante|cents?|mille|millions?|milliards?|dizaines?|centaines?|tiers|moiti[ée]|quarts?|(?:doubl|tripl|quadrupl)${L}*|(?:deux|trois) (?:fois|points?|pour))(?!${L})`,
  "gi"
);
const lettresDe = (texte) => (String(texte ?? "").toLowerCase().match(EN_LETTRES) ?? []);

/** Coupe après un point suivi d'une espace et d'une majuscule : « 3,5 % » et « S.A. » restent entiers. */
export const phrases = (texte) => String(texte ?? "").replace(/\s+/g, " ").trim().split(/(?<=[.!?…])\s+(?=[A-ZÀ-Ý«"])/).filter(Boolean);

/** Phrases gardées, et nombre de phrases retirées. */
export function filtrerPhrases(texte, constats) {
  const permis = new Set(constats.flatMap((c) => [...nombresDe(c), ...lettresDe(c), ...(/M€/.test(c) ? ["million", "millions"] : [])]));
  const gardees = [];
  let retirees = 0;
  for (const p of phrases(texte)) {
    if (estConseil(p) || parleAuLecteur(p) || [...nombresDe(p), ...lettresDe(p)].some((n) => !permis.has(n))) retirees++;
    else gardees.push(p);
  }
  return { gardees, retirees };
}

/** Rédaction contrôlée. `null` si rien n'a survécu : l'écran garde alors les constats du code. */
export function controlerRedaction(brut, constats) {
  let retirees = 0;
  const filtrer = (t) => {
    const r = filtrerPhrases(typeof t === "string" ? t : "", constats);
    retirees += r.retirees;
    return r.gardees.join(" ");
  };
  const liste = (l) => (Array.isArray(l) ? l.slice(0, 3).map(filtrer).filter(Boolean) : []);
  const synthese = filtrer(brut?.synthese);
  const tensions = liste(brut?.tensions);
  const aVerifier = liste(brut?.aVerifier);
  return synthese || tensions.length || aVerifier.length ? { synthese, tensions, aVerifier, retirees } : null;
}
