import {
  applyOperationsToBourse, chronologicalOperations, normalizeTicker, operationCashDelta, ratioSplit, rejouerJournal, socleComplet,
} from "./finance";

/**
 * Reconstruire l'historique d'une ligne à partir de ses ordres figés.
 *
 * Une saisie à la main sur une position fige tout ce qui précède : les ordres
 * restent dans le journal, mais ne sont plus rejoués. Leur plus-value garde le
 * PRU du jour où elle a été enregistrée, et corriger un prix n'y change rien.
 *
 * Défaire ces ordres depuis l'état d'aujourd'hui donne ce qui était détenu AVANT
 * le premier. Si ce point de départ tient debout, la ligne se rejoue en entier.
 *
 * Ce qui ne bouge JAMAIS : le nombre de titres et la poche de cash. Une ligne
 * dont le rejeu ne les retrouve pas est laissée telle quelle, avec la raison.
 *
 * Module pur : rien n'est écrit ici.
 */

const EPSILON = 1e-6;
const SUR_TITRES = new Set(["ACHAT", "VENTE", "SPLIT"]);
const realise = (operations, ids) =>
  operations.reduce((s, op) => s + (op.type === "VENTE" && ids.has(op.id) ? Number(op.plusValueRealisee) || 0 : 0), 0);

/** Titres détenus avant le premier ordre figé, sans jamais plafonner à zéro. */
function titresAvant(lot, ordres) {
  let q = lot?.quantity || 0;
  for (const op of [...ordres].reverse()) {
    const n = Number(op.quantity) || 0;
    if (op.type === "ACHAT") q -= n;
    else if (op.type === "VENTE") q += n;
    else q /= ratioSplit(op);
  }
  return Math.abs(q) < EPSILON ? 0 : q;
}

/**
 * Prix de revient de départ qui redonne le PRU d'aujourd'hui. Le PRU final en
 * dépend linéairement : deux essais suffisent. `null` s'il ne se déduit pas.
 */
function pruDeDepart(ticker, quantite, ordres, pruVoulu) {
  const finalPour = (pru) => rejouerJournal(ordres, { [ticker]: { quantity: quantite, pru } }).lots.get(ticker)?.pru ?? 0;
  const a = finalPour(0);
  const pente = finalPour(1) - a;
  if (!(pruVoulu > 0) || Math.abs(pente) < 1e-9) return null;
  const pru = (pruVoulu - a) / pente;
  return pru > 0 ? pru : null;
}

/** Le socle sans les ordres figés de cette ligne. Le cash d'ouverture recule d'autant. */
function degeler(baseline, ticker, ordres, depart) {
  const ids = new Set(ordres.map((op) => op.id));
  const lots = { ...baseline.lots };
  delete lots[ticker];
  if (depart) lots[ticker] = depart;
  return {
    ...baseline,
    operationIds: baseline.operationIds.filter((id) => !ids.has(id)),
    cashOpening: (baseline.cashOpening || 0) - ordres.reduce((s, op) => s + operationCashDelta(op), 0),
    lots,
  };
}

function essayer(bourse, ticker, ordres) {
  const baseline = socleComplet(bourse);
  const lot = baseline.lots?.[ticker];
  const position = (bourse.positions || []).find((p) => normalizeTicker(p.ticker) === ticker);
  if (position?.currency && position.currency !== "EUR") return { raison: "Cotée en devise : le taux de change de l'époque manque." };

  const avant = titresAvant(lot, ordres);
  if (avant < 0) return { raison: "Plus d'achats que de titres : une vente manque au journal." };
  let depart = null;
  if (avant > 0) {
    const pru = pruDeDepart(ticker, avant, ordres, lot?.quantity > EPSILON ? lot.pru : 0);
    if (pru == null) return { raison: "Des titres achetés avant le journal ont été vendus : leur prix d'achat manque." };
    depart = { quantity: avant, pru, totalBuyFees: 0, at: ordres[0].date };
  }

  const essai = applyOperationsToBourse({ ...bourse, ledgerBaseline: degeler(baseline, ticker, ordres, depart) }, bourse.operations);
  const apres = essai.positions.find((p) => normalizeTicker(p.ticker) === ticker);
  const memesTitres = Math.abs((apres?.quantity || 0) - (position?.quantity || 0)) < 1e-4;
  const memeCash = Math.abs(essai.cash_pocket - (bourse.cash_pocket || 0)) < 0.005;
  if (!memesTitres || !memeCash) return { raison: "Le journal ne retombe pas sur tes titres ou ton cash : un ordre manque." };
  return { essai, position, apres };
}

/** Ordres figés par ligne, du plus ancien au plus récent. */
function figesParTicker(bourse) {
  const figees = new Set(bourse?.ledgerBaseline?.operationIds || []);
  const parTicker = new Map();
  for (const op of chronologicalOperations((bourse?.operations || []).filter((o) => figees.has(o.id) && SUR_TITRES.has(o.type)))) {
    const ticker = normalizeTicker(op.asset);
    if (ticker) parTicker.set(ticker, [...(parTicker.get(ticker) || []), op]);
  }
  return parTicker;
}

/**
 * Ce que la reconstruction changerait, ligne par ligne.
 * @returns {{ticker, nom, ordres: number, possible: boolean, raison?: string, change?: boolean,
 *            pruAvant?: number, pruApres?: number, realiseAvant?: number, realiseApres?: number}[]}
 */
export function apercuReconstruction(bourse) {
  return [...figesParTicker(bourse)].map(([ticker, ordres]) => {
    const { essai, raison, position, apres } = essayer(bourse, ticker, ordres);
    const base = { ticker, nom: position?.name || bourse.noms?.[ticker] || ticker, ordres: ordres.length };
    if (!essai) return { ...base, possible: false, raison };
    const ids = new Set(bourse.operations.filter((op) => normalizeTicker(op.asset) === ticker).map((op) => op.id));
    const chiffres = {
      pruAvant: position?.pru ?? null,
      pruApres: apres?.pru ?? null,
      realiseAvant: realise(bourse.operations, ids),
      realiseApres: realise(essai.operations, ids),
    };
    const change =
      Math.abs((chiffres.pruAvant ?? 0) - (chiffres.pruApres ?? 0)) >= 0.005 || Math.abs(chiffres.realiseAvant - chiffres.realiseApres) >= 0.005;
    return { ...base, possible: true, change, ...chiffres };
  });
}

/** Reconstruit les lignes choisies. Une ligne impossible est ignorée. */
export function reconstruire(bourse, tickers) {
  const voulus = new Set(tickers);
  let suivant = bourse;
  for (const [ticker, ordres] of figesParTicker(bourse)) {
    if (!voulus.has(ticker)) continue;
    suivant = essayer(suivant, ticker, ordres).essai ?? suivant;
  }
  return suivant;
}
