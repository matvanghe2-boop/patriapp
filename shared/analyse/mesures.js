/**
 * Mesures brutes d'une valeur : un nombre par critère du catalogue, ou `null`.
 *
 * `null` veut dire « non évaluable », jamais « mauvais ». Chaque division
 * vérifie son dénominateur, et chaque ratio qui perd son sens (PER d'une
 * société en perte, dette rapportée à un EBITDA négatif) rend `null` au lieu
 * d'un nombre trompeur.
 *
 * Module pur, partagé par la collecte hebdomadaire (Node) et par le
 * navigateur, qui s'en sert pour une valeur absente de l'univers.
 */

import { notePiotroski } from "../piotroski.js";

const SEANCES_AN = 252;
const JOUR_MS = 86_400_000;

const nb = (v) => (Number.isFinite(v) ? v : null);
const div = (a, b) => (nb(a) != null && nb(b) != null && b !== 0 ? a / b : null);
const fois = (v, k) => (v == null ? null : v * k);
const plafond = (v, max) => (v == null ? null : Math.min(v, max));
const moyenne = (l) => (l.length ? l.reduce((s, v) => s + v, 0) / l.length : null);

function ecartType(liste) {
  if (liste.length < 2) return null;
  const m = moyenne(liste);
  return Math.sqrt(liste.reduce((s, v) => s + (v - m) ** 2, 0) / (liste.length - 1));
}

/** Années entre deux dates ISO. */
const annees = (de, a) => (new Date(a) - new Date(de)) / (365.25 * JOUR_MS);

/**
 * Croissance annuelle moyenne d'une ligne des comptes, en %. `null` sous deux
 * ans d'écart, ou si une borne n'est pas positive : une croissance calculée
 * depuis une perte n'a pas de sens.
 */
export function croissanceAnnuelle(historique, lire) {
  const points = historique.map((e) => ({ date: e.exercice, v: nb(lire(e)) })).filter((p) => p.v != null);
  if (points.length < 2) return null;
  const [debut, fin] = [points[0], points.at(-1)];
  const duree = annees(debut.date, fin.date);
  if (duree < 1.5 || debut.v <= 0 || fin.v <= 0) return null;
  return ((fin.v / debut.v) ** (1 / duree) - 1) * 100;
}

/** Dette nette. Yahoo ne publie pas toujours `NetDebt` : recalculée sinon. */
export function detteNette(e) {
  const tresorerie = nb(e?.CashCashEquivalentsAndShortTermInvestments) ?? nb(e?.CashAndCashEquivalents);
  const dette = nb(e?.TotalDebt);
  if (dette != null && tresorerie != null) return dette - tresorerie;
  return nb(e?.NetDebt);
}

/** Z'' d'Altman, version sans valeur de marché, valable hors industrie. */
export function altman(e) {
  const actif = nb(e?.TotalAssets);
  const dettes = nb(e?.TotalLiabilitiesNetMinorityInterest);
  const termes = [e?.CurrentAssets, e?.CurrentLiabilities, e?.RetainedEarnings, e?.EBIT, e?.StockholdersEquity].map(nb);
  if (!(actif > 0) || !(dettes > 0) || termes.includes(null)) return null;
  const [courant, exigible, reserves, ebit, propres] = termes;
  return (6.56 * (courant - exigible)) / actif + (3.26 * reserves) / actif + (6.72 * ebit) / actif + (1.05 * propres) / dettes;
}

/** M-score de Beneish à huit variables, exercice `t` face à `p`. */
export function beneish(t, p) {
  if (!t || !p) return null;
  const parVentes = (e, cle) => div(e[cle], e.TotalRevenue);
  const qualiteActif = (e) => {
    const part = div(nb(e.CurrentAssets) != null && nb(e.NetPPE) != null ? e.CurrentAssets + e.NetPPE : null, e.TotalAssets);
    return part == null ? null : 1 - part;
  };
  const amortissement = (e) =>
    div(e.ReconciledDepreciation, nb(e.ReconciledDepreciation) != null && nb(e.NetPPE) != null ? e.ReconciledDepreciation + e.NetPPE : null);
  const levier = (e) => div(e.TotalLiabilitiesNetMinorityInterest, e.TotalAssets);

  const dsri = div(parVentes(t, "AccountsReceivable"), parVentes(p, "AccountsReceivable"));
  const gmi = div(parVentes(p, "GrossProfit"), parVentes(t, "GrossProfit"));
  const aqi = div(qualiteActif(t), qualiteActif(p));
  const sgi = div(t.TotalRevenue, p.TotalRevenue);
  const depi = div(amortissement(p), amortissement(t));
  const sgai = div(parVentes(t, "SellingGeneralAndAdministration"), parVentes(p, "SellingGeneralAndAdministration"));
  const lvgi = div(levier(t), levier(p));
  const tata = div(nb(t.NetIncome) != null && nb(t.OperatingCashFlow) != null ? t.NetIncome - t.OperatingCashFlow : null, t.TotalAssets);

  const termes = [dsri, gmi, aqi, sgi, depi, sgai, lvgi, tata];
  if (termes.includes(null)) return null;
  // Un rapport négatif (marge brute négative, actif incorporel négatif) sort
  // du domaine sur lequel l'indice a été construit.
  if (termes.slice(0, 7).some((v) => v < 0)) return null;
  return (
    -4.84 + 0.92 * dsri + 0.528 * gmi + 0.404 * aqi + 0.892 * sgi + 0.115 * depi - 0.172 * sgai - 0.327 * lvgi + 4.679 * tata
  );
}

export const ACTUALISATION = { taux: 0.085, infini: 0.02, duree: 10 };

/**
 * Croissance implicite : à quel rythme la trésorerie libre doit grandir
 * pendant dix ans pour que la valeur actualisée égale le prix payé.
 * Bornée à −30 % et +60 % par an : au-delà, le résultat ne dit plus rien.
 */
export function croissanceImplicite(valeurEntreprise, tresorerieLibre, { taux, infini, duree } = ACTUALISATION) {
  if (!(valeurEntreprise > 0) || !(tresorerieLibre > 0)) return null;
  const valeur = (g) => {
    let flux = tresorerieLibre;
    let total = 0;
    for (let an = 1; an <= duree; an++) {
      flux *= 1 + g;
      total += flux / (1 + taux) ** an;
    }
    return total + (flux * (1 + infini)) / (taux - infini) / (1 + taux) ** duree;
  };
  let bas = -0.3;
  let haut = 0.6;
  if (valeur(bas) > valeurEntreprise || valeur(haut) < valeurEntreprise) return null;
  for (let i = 0; i < 60; i++) {
    const milieu = (bas + haut) / 2;
    if (valeur(milieu) < valeurEntreprise) bas = milieu;
    else haut = milieu;
  }
  return ((bas + haut) / 2) * 100;
}

// ─── Cours ───────────────────────────────────────────────────────────────────

/** Clôtures propres et triées ; `prix` tient compte des dividendes versés. */
export function preparerSerie(serie = []) {
  return (serie || [])
    .filter((p) => p?.date && Number.isFinite(p.close) && p.close > 0)
    .map((p) => ({ date: p.date, close: p.close, prix: p.adjClose > 0 ? p.adjClose : p.close }))
    .sort((a, b) => (a.date < b.date ? -1 : 1));
}

/** Plus forte baisse, en % positif, entre un sommet et le creux qui le suit. */
export function perteMaximale(prix) {
  let sommet = -Infinity;
  let pire = 0;
  for (const p of prix) {
    if (p > sommet) sommet = p;
    pire = Math.max(pire, 1 - p / sommet);
  }
  return pire * 100;
}

/** Rendements hebdomadaires, indexés par numéro de semaine : deux places n'ont pas les mêmes fériés. */
export function rendementsHebdo(serie) {
  const parSemaine = new Map();
  // Dimanche 4 janvier 1970 : les semaines vont du dimanche au samedi. En cours
  // hebdomadaires, Yahoo date Paris du dimanche (lundi minuit, en UTC) et New York
  // du lundi : coupées au lundi, les deux places se comparaient à une semaine près.
  for (const p of serie) parSemaine.set(Math.floor((Date.parse(p.date) / JOUR_MS - 3) / 7), p.prix);
  const semaines = [...parSemaine.keys()].sort((a, b) => a - b);
  const sortie = new Map();
  for (let i = 1; i < semaines.length; i++) {
    if (semaines[i] - semaines[i - 1] === 1) {
      sortie.set(semaines[i], parSemaine.get(semaines[i]) / parSemaine.get(semaines[i - 1]) - 1);
    }
  }
  return sortie;
}

/** Bêta sur les semaines communes des deux dernières années ; `null` sous un an. */
export function betaHebdo(serie, serieIndice) {
  const a = rendementsHebdo(serie);
  const b = rendementsHebdo(serieIndice);
  const communes = [...a.keys()].filter((s) => b.has(s)).slice(-104);
  if (communes.length < 52) return null;
  const x = communes.map((s) => b.get(s));
  const y = communes.map((s) => a.get(s));
  const [mx, my] = [moyenne(x), moyenne(y)];
  let cov = 0;
  let variance = 0;
  for (let i = 0; i < x.length; i++) {
    cov += (x[i] - mx) * (y[i] - my);
    variance += (x[i] - mx) ** 2;
  }
  return variance > 0 ? cov / variance : null;
}

/**
 * Critères tirés des cours. Exige l'historique correspondant : une société
 * cotée depuis huit mois n'a pas d'élan sur douze mois, et le dire vaut mieux
 * que de calculer sur ce qu'on a.
 */
export function mesuresDeCours(serieBrute, serieIndiceBrute = []) {
  const serie = preparerSerie(serieBrute);
  const n = serie.length;
  const prix = serie.map((p) => p.prix);
  const cloture = serie.map((p) => p.close);
  const recul = (jours) => (n > jours ? prix[n - 1 - jours] : null);

  const annee = cloture.slice(-SEANCES_AN);
  const [min, max] = [Math.min(...annee), Math.max(...annee)];
  const troisAns = prix.slice(-3 * SEANCES_AN);
  const rendements = prix.slice(-SEANCES_AN - 1).map((p, i, l) => (i ? p / l[i - 1] - 1 : null)).slice(1);
  const rapport = div(recul(21), recul(SEANCES_AN - 1));

  return {
    momentumPct: rapport == null ? null : (rapport - 1) * 100,
    ecartMoyenne200Pct: n >= 200 ? (cloture[n - 1] / moyenne(cloture.slice(-200)) - 1) * 100 : null,
    positionAnnuellePct: n >= 200 && max > min ? ((cloture[n - 1] - min) / (max - min)) * 100 : null,
    volatilitePct: rendements.length >= 200 ? ecartType(rendements) * Math.sqrt(SEANCES_AN) * 100 : null,
    // Deux ans au moins : la pire chute de six mois ne se compare pas à celle de trois ans.
    perteMaxPct: troisAns.length >= 2 * SEANCES_AN ? perteMaximale(troisAns) : null,
    beta: betaHebdo(serie, preparerSerie(serieIndiceBrute)),
  };
}

// ─── Comptes ─────────────────────────────────────────────────────────────────

/** Londres cote en pence, mais capitalisation et comptes sont en livres. */
export const deviseDeCompte = (devise) => (devise === "GBp" || devise === "GBX" ? "GBP" : devise === "ILA" ? "ILS" : devise === "ZAc" ? "ZAR" : devise);
const uniteDeCours = (devise) => (deviseDeCompte(devise) === devise ? 1 : 100);

/**
 * Taux à appliquer aux comptes pour les ramener à la devise de cotation.
 * `null` quand il est nécessaire et inconnu : comparer des dollars à une
 * capitalisation en euros fausserait le critère de 10 % sans que rien ne le
 * signale.
 *
 * @param {(de: string, vers: string) => number|null} tauxDeChange
 */
export function tauxDesComptes(fiche, tauxDeChange = () => null) {
  const de = deviseDeCompte(fiche?.deviseComptes);
  const vers = deviseDeCompte(fiche?.devise);
  if (!de || !vers) return null;
  return de === vers ? 1 : nb(tauxDeChange(de, vers));
}

/** Critères tirés des comptes, du consensus et du prix. */
export function mesuresDeComptes(fiche, { taux = 1 } = {}) {
  const h = [...(fiche?.historique || [])].filter((e) => e?.exercice).sort((a, b) => (a.exercice < b.exercice ? -1 : 1));
  const d = h.at(-1) ?? {};
  const p = h.at(-2);

  const somme = (cle, k = 3) => {
    const v = h.slice(-k).map((e) => nb(e[cle]));
    return v.length === k && !v.includes(null) ? v.reduce((s, x) => s + x, 0) : null;
  };

  const ebitda = nb(d.EBITDA);
  const nette = detteNette(d);
  const impot = Math.min(Math.max(nb(d.TaxRateForCalcs) ?? 0.25, 0), 0.5);
  const verse = nb(d.CashDividendsPaid) == null ? null : Math.abs(d.CashDividendsPaid);
  const margesNettes = h.map((e) => div(e.NetIncome, e.TotalRevenue)).filter((v) => v != null);
  const piotroski = notePiotroski(h)?.actuelle;
  const resultat3 = somme("NetIncome");

  // Prix : tout dans la devise de cotation, à l'unité (livres, pas pence).
  const cap = nb(fiche?.capitalisation);
  const cours = div(fiche?.cours, uniteDeCours(fiche?.devise));
  const convertir = (v) => (nb(v) == null || nb(taux) == null ? null : v * taux);
  const fcfMoyen = somme("FreeCashFlow") == null ? null : somme("FreeCashFlow") / 3;
  const ve = cap != null && convertir(nette) != null ? cap + convertir(nette) : null;

  const bpa = nb(d.DilutedEPS);
  const persPasses = h.map((e) => (e.DilutedEPS > 0 ? div(e.coursCloture, e.DilutedEPS) : null)).filter((v) => v != null);
  const perCourant = bpa > 0 ? div(fiche?.cours, bpa) : null;

  const { anneeEnCours: a0, anneeSuivante: a1 } = fiche?.consensus ?? {};
  const suivi = (a) => (a?.numAnalystes ?? 0) >= 2;
  const bpaAttendu = suivi(a1) ? nb(a1.bpaEstime) : suivi(a0) ? nb(a0.bpaEstime) : null;

  return {
    roicPct: d.InvestedCapital > 0 ? fois(div(nb(d.EBIT) == null ? null : d.EBIT * (1 - impot), d.InvestedCapital), 100) : null,
    roePct: d.StockholdersEquity > 0 ? fois(div(d.NetIncome, d.StockholdersEquity), 100) : null,
    margeOperationnellePct: d.TotalRevenue > 0 ? fois(div(d.EBIT, d.TotalRevenue), 100) : null,
    rentabiliteBrutePct: fois(div(d.GrossProfit, d.TotalAssets), 100),
    conversionTresorerie: resultat3 > 0 ? div(somme("OperatingCashFlow"), resultat3) : null,
    instabiliteMargePts: margesNettes.length >= 3 ? fois(ecartType(margesNettes), 100) : null,

    piotroski: piotroski?.evalues >= 7 ? (piotroski.score / piotroski.evalues) * 9 : null,
    detteNetteSurEbitda: ebitda > 0 ? div(nette, ebitda) : null,
    couvertureInterets: d.InterestExpense > 0 ? plafond(div(d.EBIT, d.InterestExpense), 100) : null,
    altman: altman(d),
    beneish: beneish(d, p),

    croissanceCaPct: croissanceAnnuelle(h, (e) => e.TotalRevenue),
    croissanceBpaPct: croissanceAnnuelle(h, (e) => e.DilutedEPS),
    croissanceAttenduePct:
      suivi(a0) && suivi(a1) && a0.bpaEstime > 0 && nb(a1.bpaEstime) != null ? (a1.bpaEstime / a0.bpaEstime - 1) * 100 : null,
    revisionBpaPct:
      suivi(a0) && a0.bpaIlYA90Jours > 0 && nb(a0.bpaEstime) != null ? (a0.bpaEstime / a0.bpaIlYA90Jours - 1) * 100 : null,

    rendementBeneficePct: fois(div(convertir(bpaAttendu), cours), 100),
    rendementFcfPct: cap > 0 ? fois(div(convertir(d.FreeCashFlow), cap), 100) : null,
    evEbitda: ebitda > 0 && ve > 0 ? div(ve, convertir(ebitda)) : null,
    prixActifNet: d.StockholdersEquity > 0 ? div(cap, convertir(d.StockholdersEquity)) : null,
    perVsPassePct: persPasses.length >= 3 && perCourant != null ? (perCourant / moyenne(persPasses) - 1) * 100 : null,
    croissanceImplicitePct: croissanceImplicite(ve, convertir(fcfMoyen)),

    ...mesuresDeDividende(fiche, h, d, verse),
  };
}

/**
 * Le nombre d'actions concerne tout le monde ; le reste n'a d'objet que si la
 * société verse un dividende (`verseDividende`, lu par la notation).
 */
function mesuresDeDividende(fiche, h, d, verse) {
  const variationActionsPct = croissanceAnnuelle(h, (e) => e.OrdinarySharesNumber);
  if (!verseDividende(fiche)) {
    return { rendementPct: null, payoutPct: null, couvertureDividende: null, croissanceDividendePct: null, variationActionsPct };
  }
  return {
    rendementPct: nb(fiche.rendementPct),
    payoutPct: verse > 0 && d.NetIncome > 0 ? (verse / d.NetIncome) * 100 : null,
    couvertureDividende: verse > 0 ? plafond(div(d.FreeCashFlow, verse), 20) : null,
    croissanceDividendePct: croissanceAnnuelle(h, (e) =>
      nb(e.CashDividendsPaid) == null ? null : div(Math.abs(e.CashDividendsPaid), e.OrdinarySharesNumber)
    ),
    variationActionsPct,
  };
}

export const verseDividende = (fiche) => nb(fiche?.rendementPct) != null && fiche.rendementPct > 0;

/** Toutes les mesures d'une valeur. */
export function mesurer({ fiche, serie = [], serieIndice = [], tauxDeChange }) {
  return {
    ...mesuresDeComptes(fiche, { taux: tauxDesComptes(fiche, tauxDeChange) }),
    ...mesuresDeCours(serie, serieIndice),
  };
}
