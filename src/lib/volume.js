import { eur, lireNombre } from "./finance";
import { estPaye, mensualiser, prelevementsDuMois, FREQUENCES } from "./abonnements";

/**
 * Ce que montrent les objets 3D, sans une ligne de 3D.
 *
 * Un objet en volume reste un graphique : la pente de la balance, la hauteur
 * d'une pile, l'épaisseur du filon d'or sont des chiffres. Ils sont calculés
 * ici, en fonctions pures, pour être vérifiés sans carte graphique ; les
 * scènes (`components/volume/scenes/`) ne font que les dessiner.
 */

const borner = (x, min = 0, max = 1) => Math.min(max, Math.max(min, x));

// ─── Balance de l'allocation cible ───────────────────────────────────────────

/** Au-delà, les plateaux toucheraient le socle. */
const PENTE_MAX = 0.3;

/**
 * Angle du fléau, en radians. Zéro sur la cible ; positif quand l'épargne (à
 * gauche) pèse trop, négatif quand c'est la bourse.
 */
export function inclinaisonBalance({ partBourse, cible }) {
  return borner(((cible - partBourse) / 100) * 1.35, -PENTE_MAX, PENTE_MAX);
}

const LINGOTS_BALANCE = 9;
const PIECES_BALANCE = 48;

/** Ce qui est posé sur chaque plateau. Une poche qui existe montre au moins un objet. */
export function chargeBalance(partBourse) {
  const p = borner(partBourse, 0, 100);
  return {
    lingots: p < 100 ? Math.max(1, Math.round(((100 - p) / 100) * LINGOTS_BALANCE)) : 0,
    pieces: p > 0 ? Math.max(1, Math.round((p / 100) * PIECES_BALANCE)) : 0,
  };
}

// ─── Trieuse de pièces ───────────────────────────────────────────────────────

/** Nombre de pièces de chaque tube : le plus gros montant remplit le sien. */
export function repartirPieces(lignes = [], pleine = 30) {
  const maximum = lignes.reduce((m, l) => Math.max(m, l.montant || 0), 0);
  return lignes.map((l) =>
    l.montant > 0 && maximum > 0 ? Math.max(1, Math.round((l.montant / maximum) * pleine)) : 0
  );
}

// ─── Coffre et lingot ────────────────────────────────────────────────────────

/**
 * Valeur ronde d'un lingot (1, 2 ou 5 suivis de zéros) pour que le coffre en
 * contienne `max` au plus.
 */
export function pasLingots(total, max = 30) {
  if (!(total > 0)) return { pas: 0, nombre: 0 };
  for (let dizaine = 1; ; dizaine *= 10) {
    for (const unite of [1, 2, 5]) {
      const pas = unite * dizaine;
      const nombre = Math.round(total / pas);
      if (nombre <= max) return { pas, nombre: Math.max(1, nombre) };
    }
  }
}

/** Le lingot porte le patrimoine gravé, sauf en mode discret. */
export function texteGrave(montant, discret) {
  return discret ? "PATRIUM" : eur(montant);
}

// ─── Montagne de la performance ──────────────────────────────────────────────

const JOUR = 86_400_000;
const jourMs = (iso) => Date.parse(`${iso}T00:00:00Z`);

/**
 * Valeur et capital à l'instant `t`, en ligne droite entre les deux relevés qui
 * l'entourent. `jours` : les dates de `suite` en millisecondes, lues une seule
 * fois (relues à chaque point, c'était 85 000 lectures pour deux ans).
 */
function releveA(suite, jours, t) {
  let k = 0;
  while (k < suite.length - 2 && jours[k + 1] <= t) k++;
  const [a, b] = [suite[k], suite[k + 1]];
  const f = borner((t - jours[k]) / (jours[k + 1] - jours[k]));
  return {
    valeur: a.valeur + (b.valeur - a.valeur) * f,
    capital: a.capital + (b.capital - a.capital) * f,
  };
}

/**
 * Relevés ramenés à `n` points espacés régulièrement dans le TEMPS : un mois
 * sans relevé garde sa longueur sur la crête. `u` va de 0 (premier jour) à 1.
 * Le record garde son jour exact. `null` s'il n'y a pas deux jours différents.
 *
 * Chaque point porte deux paires : `valeur` et `capital`, à LIRE, sont ceux du
 * jour entier `date` ; `crete` et `roche`, à DESSINER, suivent l'instant exact
 * (sans quoi une courte période monterait en escalier) et passent par le record.
 */
export function serieRelief(releves = [], n = 121) {
  const parDate = new Map();
  for (const r of releves) {
    if (r?.date && Number.isFinite(r.valeur) && Number.isFinite(r.capital)) parDate.set(r.date, r);
  }
  const suite = [...parDate.values()].sort((a, b) => a.date.localeCompare(b.date));
  if (suite.length < 2) return null;

  const jours = suite.map((r) => jourMs(r.date));
  const debut = jours[0];
  const duree = jours.at(-1) - debut;
  const points = Array.from({ length: n }, (_, i) => {
    const u = i / (n - 1);
    const t = debut + u * duree;
    const jour = Math.round(t / JOUR) * JOUR;
    const trace = releveA(suite, jours, t);
    return {
      u,
      date: new Date(jour).toISOString().slice(0, 10),
      ...releveA(suite, jours, jour),
      crete: trace.valeur,
      roche: trace.capital,
    };
  });

  const plusHaut = suite.reduce((m, r) => (r.valeur >= m.valeur ? r : m), suite[0]);
  const record = { u: (jourMs(plusHaut.date) - debut) / duree, date: plusHaut.date, valeur: plusHaut.valeur };
  // La crête monte jusqu'au record au point le plus proche : sans cela, un pic
  // d'un seul jour disparaîtrait entre deux points et le drapeau flotterait.
  const sommet = points[Math.round(record.u * (n - 1))];
  sommet.crete = Math.max(sommet.crete, record.valeur);

  const haut = Math.max(...points.map((p) => Math.max(p.crete, p.roche)));
  const creux = Math.min(...points.map((p) => Math.min(p.crete, p.roche)));
  // Une période plate garde un relief discret au lieu de dents de scie.
  const ampleur = Math.max(haut - creux, Math.abs(haut) * 0.02, 1);
  return { points, record, haut: creux + ampleur, bas: creux - ampleur * 0.14 };
}

// ─── Sablier de la projection ────────────────────────────────────────────────

/** Capital, versements et intérêts à un instant `annee` (fractionnaire). */
export function etatProjection(serie = [], annee = 0) {
  if (serie.length === 0) return { total: 0, versed: 0, interets: 0 };
  const a = borner(annee, 0, serie.length - 1);
  const i = Math.floor(a);
  const j = Math.min(serie.length - 1, i + 1);
  const f = a - i;
  const total = serie[i].total + (serie[j].total - serie[i].total) * f;
  const versed = serie[i].versed + (serie[j].versed - serie[i].versed) * f;
  return { total, versed, interets: total - versed };
}

// ─── Maison ──────────────────────────────────────────────────────────────────

/**
 * Part du coût total qui appartient à l'acheteur après `an` années de
 * mensualités constantes, et capital encore dû.
 */
export function partPayee({ coutTotal, emprunt, tauxPct, dureeAns }, an) {
  if (!(coutTotal > 0)) return { part: 0, reste: 0 };
  if (!(emprunt > 0) || an >= dureeAns) return { part: 1, reste: 0 };
  const r = (tauxPct || 0) / 100 / 12;
  const n = Math.max(1, Math.round(dureeAns * 12));
  const m = borner(an, 0, dureeAns) * 12;
  const reste =
    r === 0
      ? emprunt * (1 - m / n)
      : (emprunt * (Math.pow(1 + r, n) - Math.pow(1 + r, m))) / (Math.pow(1 + r, n) - 1);
  return { part: borner((coutTotal - reste) / coutTotal), reste };
}

// ─── Planètes des abonnements ────────────────────────────────────────────────

/**
 * Recule la date saisie de deux ans (un multiple de toutes les périodes) :
 * `prochaine_date` tombe souvent le mois prochain, et le calendrier du mois
 * en cours ne regarde qu'après elle.
 */
function depuisDeuxAns(sub) {
  if (!sub.prochaine_date) return sub;
  if (FREQUENCES[sub.frequence]?.jours) {
    const d = new Date(`${sub.prochaine_date}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - 7 * 104);
    return { ...sub, prochaine_date: d.toISOString().slice(0, 10) };
  }
  const [a, reste] = [Number(sub.prochaine_date.slice(0, 4)), sub.prochaine_date.slice(4)];
  return { ...sub, prochaine_date: `${a - 2}${reste}` };
}

/**
 * Les abonnements payés, une planète chacun. `jour` est celui du prélèvement
 * de ce mois-ci ; `null` quand rien n'est prélevé ce mois (annuel, ou date
 * inconnue). Au-delà de `max`, les plus chers restent et `autres` compte le
 * reste ; `prelevements` les couvre tous.
 */
export function planetesDuMois(subs = [], aujourdhui, max = 8) {
  const payes = (subs || []).filter(estPaye);
  const { jours, nbJours } = prelevementsDuMois(payes.map(depuisDeuxAns), aujourdhui.slice(0, 7));
  const jourDe = new Map();
  for (const { jour, items } of jours) {
    for (const { sub } of items) if (!jourDe.has(sub.id)) jourDe.set(sub.id, jour);
  }
  const gardes = new Set(
    [...payes]
      .sort((a, b) => mensualiser(b) - mensualiser(a))
      .slice(0, max)
      .map((s) => s.id)
  );
  return {
    nbJours,
    planetes: payes
      .filter((s) => gardes.has(s.id))
      .map((s) => ({
        id: s.id,
        nom: s.label || "Sans nom",
        montant: lireNombre(s.montant) ?? 0,
        mensuel: mensualiser(s),
        periode: s.frequence && s.frequence !== "mensuelle" ? FREQUENCES[s.frequence]?.court || "" : "",
        jour: jourDe.get(s.id) ?? null,
      })),
    autres: Math.max(0, payes.length - gardes.size),
    prelevements: jours.map(({ jour, total }) => ({ jour, montant: total })),
  };
}

/** Ce qui est parti du compte le `jour` du mois, inclus. */
export function dejaPreleve(prelevements = [], jour) {
  return prelevements.reduce((s, p) => (p.jour <= jour ? s + p.montant : s), 0);
}

// ─── Globe ───────────────────────────────────────────────────────────────────

/** Latitude et longitude où planter la colonne de chaque zone (voir chiffreAffairesZones.js). */
export const POSITION_ZONES = {
  France: [47, 2.4],
  "Europe hors France": [50.5, 13],
  Amériques: [39, -98],
  "Asie-Pacifique": [28, 112],
  "Afrique & Moyen-Orient": [17, 32],
};

/** Rotation du globe qui amène une longitude face au regard. */
export const vueDuGlobe = (longitude) => -Math.PI / 2 - (longitude * Math.PI) / 180;
