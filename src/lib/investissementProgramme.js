import { todayIso, normalizeTicker } from "./finance";

/**
 * Investissement programmé : un achat prévu chaque mois, et ce qui a vraiment
 * été acheté d'après le journal.
 *
 * L'appli ne passe aucun ordre. Un plan est
 * `{ id, ticker, nom, montant, jour, debut, actif, pauses: [{ du, au }] }`, rangé
 * dans `bourse.plansInvestissement` (donc sauvegardé et synchronisé avec elle).
 *
 * Chaque achat se rattache à l'échéance la PLUS PROCHE, pas au mois où il
 * tombe : l'ordre prévu le 28 et passé le 2 honore bien le mois précédent.
 */

/** Jours laissés après l'échéance avant de parler d'oubli (week-end, délai du courtier). */
export const DELAI_JOURS = 3;

const numero = (mois) => Number(mois.slice(0, 4)) * 12 + Number(mois.slice(5, 7)) - 1;
const moisDe = (n) => `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, "0")}`;
const jourAbsolu = (iso) => Math.round(Date.parse(`${iso}T00:00:00Z`) / 86_400_000);

/** Échéance d'un mois ; le 31 devient le dernier jour des mois plus courts. */
export function echeanceDuMois(mois, jour) {
  const dernier = new Date(Date.UTC(Number(mois.slice(0, 4)), Number(mois.slice(5, 7)), 0)).getUTCDate();
  return `${mois}-${String(Math.min(Math.max(1, Math.trunc(Number(jour)) || 1), dernier)).padStart(2, "0")}`;
}

/** Met en pause ou reprend. La période est gardée : ses échéances ne sont pas dues. */
export function basculerPause(plan, aujourdhui = todayIso()) {
  const pauses = plan.pauses || [];
  return plan.actif !== false
    ? { ...plan, actif: false, pauses: [...pauses, { du: aujourdhui, au: null }] }
    : { ...plan, actif: true, pauses: pauses.map((p) => (p.au ? p : { ...p, au: aujourdhui })) };
}

function echeanceLaPlusProche(date, jour) {
  const n = numero(date.slice(0, 7));
  return [n + 1, n, n - 1]
    .map((m) => echeanceDuMois(moisDe(m), jour))
    .reduce((a, b) => (Math.abs(jourAbsolu(b) - jourAbsolu(date)) < Math.abs(jourAbsolu(a) - jourAbsolu(date)) ? b : a));
}

/**
 * Où en est un plan.
 * @returns {{prochaine: string|null, oublie: string|null, echeances: number, faites: number, prevu: number, reel: number}}
 *   `oublie` : la dernière échéance passée sans achat, au-delà du délai.
 */
export function suiviPlan(plan, operations = [], aujourdhui = todayIso()) {
  const montant = Math.max(0, Number(plan?.montant) || 0);
  const debut = plan?.debut || aujourdhui;
  const premier = numero(debut.slice(0, 7)) + (echeanceDuMois(debut.slice(0, 7), plan?.jour) < debut ? 1 : 0);

  const achats = new Map();
  for (const op of operations || []) {
    if (op?.type !== "ACHAT" || !op.date || op.date > aujourdhui || normalizeTicker(op.asset) !== normalizeTicker(plan?.ticker)) continue;
    const echeance = echeanceLaPlusProche(op.date, plan.jour);
    const somme = (Number(op.quantity) || 0) * (Number(op.price) || 0) + (Number(op.fees) || 0);
    achats.set(echeance, (achats.get(echeance) || 0) + somme);
  }

  const pauses = plan?.pauses || [];
  const enPause = (e) => pauses.some((p) => p.du <= e && (!p.au || e < p.au));

  const dues = [];
  let prochaine = null;
  for (let n = premier; prochaine == null; n++) {
    const e = echeanceDuMois(moisDe(n), plan?.jour);
    // Achetée en avance, une échéance compte déjà ; on attend la suivante.
    if (e >= aujourdhui && !achats.has(e)) prochaine = e;
    else if (achats.has(e) || !enPause(e)) dues.push(e);
  }

  const derniere = dues.at(-1);
  // Une pause posée après l'échéance manquée la règle : on ne la rappelle pas à la reprise.
  const enRetard =
    derniere && !achats.has(derniere) && jourAbsolu(aujourdhui) - jourAbsolu(derniere) > DELAI_JOURS && !pauses.some((p) => p.du > derniere);
  const actif = plan?.actif !== false;
  return {
    prochaine: actif ? prochaine : null,
    oublie: actif && enRetard ? derniere : null,
    echeances: dues.length,
    faites: dues.filter((e) => achats.has(e)).length,
    prevu: dues.length * montant,
    reel: dues.reduce((s, e) => s + (achats.get(e) || 0), 0),
  };
}
