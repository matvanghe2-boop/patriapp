// Accès aux données fondamentales Yahoo — ratios courants, historique annuel
// et consensus d'analystes.
//
// Trois endpoints sont nécessaires, et c'est une contrainte de la source, pas
// un choix :
//
//  1. `quoteSummary` (modules `financialData`, `defaultKeyStatistics`,
//     `summaryDetail`) pour les ratios instantanés ;
//  2. `quoteSummary` (module `earningsTrend`) pour le consensus d'analystes ;
//  3. `fundamentals-timeseries` pour l'historique annuel.
//
// Le point 3 mérite une explication. Les modules historiques classiques —
// `balanceSheetHistory`, `cashflowStatementHistory` — ont été vidés par Yahoo :
// le bilan ne renvoie plus AUCUN champ, et le tableau de flux ne renvoie que
// `netIncome`. Le capex, l'EBITDA et le free cash flow ne s'obtiennent donc
// plus que par `fundamentals-timeseries`, qui est l'endpoint réellement utilisé
// par le site Yahoo aujourd'hui.
//
// Limite assumée sur les prévisions : `earningsTrend` s'arrête à l'exercice
// SUIVANT (`+1y`). On peut donc calculer un PER sur l'année en cours et sur la
// suivante, pas au-delà. Afficher une troisième année supposerait de
// l'extrapoler nous-mêmes, c'est-à-dire d'inventer un consensus.

import { YF_HEADERS, fetchJson, getYahooSession, invalidateYahooSession } from "./yahoo.js";

const BASE_SUMMARY = "https://query2.finance.yahoo.com/v10/finance/quoteSummary";
const BASE_TIMESERIES = "https://query2.finance.yahoo.com/ws/fundamentals-timeseries/v1/finance/timeseries";

/** Valeur brute d'un champ Yahoo, qui arrive sous la forme `{ raw, fmt }`. */
export function brut(champ) {
  if (champ == null) return null;
  if (typeof champ === "number") return Number.isFinite(champ) ? champ : null;
  const v = champ.raw;
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

/** Ratio Yahoo exprimé en fraction (0.1309) converti en pourcentage (13.09). */
function enPourcent(champ) {
  const v = brut(champ);
  return v == null ? null : v * 100;
}

/**
 * Appel authentifié à quoteSummary, avec renégociation de session sur échec.
 * Yahoo invalide régulièrement les crumbs ; un seul retry suffit en pratique.
 */
async function appelSummary(symbol, modules) {
  const url = (crumb) =>
    `${BASE_SUMMARY}/${encodeURIComponent(symbol)}?modules=${modules.join(",")}${crumb ? `&crumb=${encodeURIComponent(crumb)}` : ""}`;

  for (let tentative = 0; tentative < 2; tentative++) {
    try {
      const session = await getYahooSession();
      const data = await fetchJson(url(session.crumb), {
        headers: { ...YF_HEADERS, Cookie: session.cookie },
      });
      const resultat = data?.quoteSummary?.result?.[0];
      if (resultat) return resultat;
    } catch {
      invalidateYahooSession();
    }
  }
  return null;
}

// Séries annuelles réellement exploitables. Volontairement restreint : chaque
// type demandé alourdit la réponse, et les séries absentes reviennent vides.
const SERIES_ANNUELLES = [
  "annualTotalRevenue",
  "annualNetIncome",
  "annualEBITDA",
  "annualCapitalExpenditure",
  "annualFreeCashFlow",
  "annualTotalDebt",
  "annualStockholdersEquity",
  // Le bénéfice par action dilué rend le PER historique EXACT : sans lui, il
  // faudrait diviser le résultat net par le nombre d'actions d'aujourd'hui,
  // ce qui fausserait toute société ayant racheté ses titres.
  "annualDilutedEPS",
  "annualBasicAverageShares",
  // Note de Piotroski : bilan et flux de deux exercices consécutifs. Mesuré
  // sur Air Liquide, Schneider, TotalEnergies, LVMH, Vusion et Apple : les six
  // séries reviennent remplies pour les quatre exercices.
  "annualTotalAssets",
  "annualOperatingCashFlow",
  "annualLongTermDebt",
  "annualCurrentAssets",
  "annualCurrentLiabilities",
  "annualGrossProfit",
  // Rachats et dilution. Le nombre d'actions EN FIN D'EXERCICE, pas le nombre
  // moyen : ce dernier tombe de 634 à 577 millions chez Air Liquide en 2025,
  // sans rachat correspondant — une donnée source erronée.
  "annualOrdinarySharesNumber",
  "annualRepurchaseOfCapitalStock",
  "annualCashDividendsPaid",
  // Moteur d'analyse (`shared/analyse`) : rentabilité du capital, défaillance
  // d'Altman, comptes embellis de Beneish. Mesuré le 2026-12-28 sur 16 valeurs
  // européennes : chaque série est remplie pour 12 à 16 d'entre elles.
  "annualEBIT",
  "annualTaxRateForCalcs",
  "annualInvestedCapital",
  "annualInterestExpense",
  "annualRetainedEarnings",
  "annualTotalLiabilitiesNetMinorityInterest",
  "annualCashCashEquivalentsAndShortTermInvestments",
  "annualCashAndCashEquivalents",
  "annualNetDebt",
  "annualAccountsReceivable",
  "annualNetPPE",
  "annualReconciledDepreciation",
  "annualSellingGeneralAndAdministration",
  // Remplaçantes des séries que Yahoo a vidées (voir `completerExercice`).
  "annualCostOfRevenue",
  "annualOperatingRevenue",
  "annualNormalizedEBITDA",
  "annualDilutedNIAvailtoComStockholders",
];

/**
 * Comble les trois lignes que Yahoo ne remplit plus.
 *
 * Constaté le 2026-12-28 : `TotalRevenue`, `EBITDA`, `DilutedEPS` et les
 * nombres moyens d'actions reviennent vides pour toutes les valeurs essayées,
 * d'Europe et des États-Unis. La fiche perdait ses marges, son PER historique
 * et une partie de la note de Piotroski, sans aucune erreur. Les séries
 * d'origine restent demandées et l'emportent si elles reviennent.
 *
 *  - chiffre d'affaires : celui du module `incomeStatementHistory` (`ca`), seul
 *    juste sur les 27 valeurs comparées ; sinon coût des ventes + marge brute ;
 *    `OperatingRevenue` en dernier, car il compte les ventes AVANT remises :
 *    729 milliards de couronnes chez Novo Nordisk, pour 309 publiés ;
 *  - EBITDA : EBIT + amortissements, sa définition ; à défaut, la version
 *    « normalisée », qui retire les éléments exceptionnels ;
 *  - bénéfice par action : résultat part du groupe ÷ actions en FIN du même
 *    exercice, jamais celles d'aujourd'hui. Une approximation, donc signalée
 *    par `bpaRecalcule`.
 */
export function completerExercice(e, ca = null) {
  const complet = { ...e };
  const plein = (v) => typeof v === "number" && Number.isFinite(v);
  if (!plein(e.TotalRevenue)) {
    if (plein(ca)) complet.TotalRevenue = ca;
    else if (plein(e.CostOfRevenue) && plein(e.GrossProfit)) complet.TotalRevenue = e.CostOfRevenue + e.GrossProfit;
    else if (plein(e.OperatingRevenue)) complet.TotalRevenue = e.OperatingRevenue;
  }
  if (!plein(e.EBITDA)) {
    if (plein(e.EBIT) && plein(e.ReconciledDepreciation)) complet.EBITDA = e.EBIT + e.ReconciledDepreciation;
    else if (plein(e.NormalizedEBITDA)) complet.EBITDA = e.NormalizedEBITDA;
  }
  const resultat = plein(e.DilutedNIAvailtoComStockholders) ? e.DilutedNIAvailtoComStockholders : e.NetIncome;
  if (!plein(e.DilutedEPS) && plein(resultat) && e.OrdinarySharesNumber > 0) {
    complet.DilutedEPS = resultat / e.OrdinarySharesNumber;
    complet.bpaRecalcule = true;
  }
  return complet;
}

/** Chiffre d'affaires par date d'exercice, lu dans `incomeStatementHistory`. */
export function chiffreAffairesParExercice(incomeStatementHistory) {
  const lignes = incomeStatementHistory?.incomeStatementHistory || [];
  return Object.fromEntries(lignes.map((e) => [e?.endDate?.fmt, brut(e?.totalRevenue)]).filter(([date, ca]) => date && ca > 0));
}

/**
 * Historique annuel tel que publié, du plus ancien au plus récent. À passer
 * par `completerExercice` avant tout calcul.
 * @returns {Array<{exercice: string, [metrique: string]: number|null}>}
 */
export async function historiqueAnnuel(symbol) {
  const params = new URLSearchParams({
    symbol,
    type: SERIES_ANNUELLES.join(","),
    // Bornes larges : Yahoo exige les deux, et ne renvoie de toute façon que
    // les exercices publiés (quatre en pratique).
    period1: "1000000000",
    period2: String(Math.floor(Date.now() / 1000)),
  });

  let data = null;
  for (let tentative = 0; tentative < 2; tentative++) {
    try {
      const session = await getYahooSession();
      params.set("crumb", session.crumb);
      data = await fetchJson(`${BASE_TIMESERIES}/${encodeURIComponent(symbol)}?${params}`, {
        headers: { ...YF_HEADERS, Cookie: session.cookie },
      });
      if (data?.timeseries?.result) break;
    } catch {
      invalidateYahooSession();
    }
  }

  const series = data?.timeseries?.result;
  if (!Array.isArray(series)) return [];

  // Yahoo renvoie une série par métrique ; on pivote vers un exercice par ligne.
  const parExercice = new Map();
  for (const serie of series) {
    const type = serie?.meta?.type?.[0];
    if (!type) continue;
    const cle = type.replace(/^annual/, "");
    for (const point of serie[type] || []) {
      if (!point?.asOfDate) continue;
      const valeur = brut(point.reportedValue);
      if (!parExercice.has(point.asOfDate)) parExercice.set(point.asOfDate, { exercice: point.asOfDate });
      parExercice.get(point.asOfDate)[cle] = valeur;
    }
  }

  return [...parExercice.values()].sort((a, b) => (a.exercice < b.exercice ? -1 : 1));
}

/**
 * Cours de clôture au plus près de chaque date d'exercice.
 *
 * Nécessaire au PER historique : sans le cours de l'époque, comparer le PER
 * d'aujourd'hui à celui d'il y a trois ans n'aurait aucun sens.
 *
 * On interroge l'endpoint `chart`, qui ne demande pas d'authentification et
 * reste disponible quand `quoteSummary` échoue.
 */
export async function coursParExercice(symbol, exercices = []) {
  if (exercices.length === 0) return {};
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=10y&interval=1mo`;
    const data = await fetchJson(url);
    const resultat = data?.chart?.result?.[0];
    const horodatages = resultat?.timestamp || [];
    const clotures = resultat?.indicators?.quote?.[0]?.close || [];
    if (horodatages.length === 0) return {};

    const sortie = {};
    for (const exercice of exercices) {
      const cible = new Date(`${exercice}T00:00:00`).getTime() / 1000;
      let meilleur = null;
      let ecartMin = Infinity;
      for (let i = 0; i < horodatages.length; i++) {
        const cloture = clotures[i];
        if (cloture == null) continue;
        const ecart = Math.abs(horodatages[i] - cible);
        // Au-delà de deux mois d'écart, le cours ne représente plus la
        // valorisation de fin d'exercice : mieux vaut ne rien afficher.
        if (ecart < ecartMin && ecart < 62 * 86400) {
          ecartMin = ecart;
          meilleur = cloture;
        }
      }
      if (meilleur != null) sortie[exercice] = meilleur;
    }
    return sortie;
  } catch {
    return {};
  }
}

/**
 * Consensus d'analystes pour l'exercice en cours et le suivant.
 * `numAnalystes` est remonté tel quel : un consensus à 1 analyste et un
 * consensus à 18 ne se lisent pas de la même façon, et masquer cette
 * différence reviendrait à donner la même autorité aux deux.
 */
export function extraireConsensus(earningsTrend) {
  const tendances = earningsTrend?.trend || [];
  const parPeriode = {};

  for (const t of tendances) {
    if (t?.period !== "0y" && t?.period !== "+1y") continue;
    const bpa = brut(t?.earningsEstimate?.avg);
    if (bpa == null) continue;
    parPeriode[t.period] = {
      exercice: t.endDate || null,
      bpaEstime: bpa,
      numAnalystes: brut(t?.earningsEstimate?.numberOfAnalysts),
      croissanceEstimeePct: enPourcent(t?.growth),
      caEstime: brut(t?.revenueEstimate?.avg),
      // Où en était cette même estimation il y a trois mois : le sens dans
      // lequel les analystes corrigent leurs chiffres.
      bpaIlYA90Jours: brut(t?.epsTrend?.["90daysAgo"]),
    };
  }

  return {
    anneeEnCours: parPeriode["0y"] ?? null,
    anneeSuivante: parPeriode["+1y"] ?? null,
  };
}

/**
 * Bénéfices publiés face aux prévisions, trimestre par trimestre.
 *
 * Seules les lignes portant les DEUX chiffres sont gardées : Yahoo renvoie
 * pour Air Liquide des trimestres avec une estimation et sans résultat
 * publié, qui ne mesurent rien. Mesuré : la série est remplie pour les
 * sociétés qui publient chaque trimestre (TotalEnergies, Apple), vide pour
 * la plupart des sociétés françaises, qui publient par semestre.
 *
 * La date de PUBLICATION n'est pas fournie, seulement la fin du trimestre :
 * la réaction du cours au lendemain de l'annonce ne peut donc pas être
 * mesurée, et n'est pas devinée.
 */
export function extraireSurprises(earningsHistory) {
  return (earningsHistory?.history || [])
    .map((h) => ({
      finTrimestre: h?.quarter?.fmt || null,
      bpaEstime: brut(h?.epsEstimate),
      bpaPublie: brut(h?.epsActual),
    }))
    .filter((h) => h.finTrimestre && h.bpaEstime != null && h.bpaPublie != null)
    .map((h) => ({
      ...h,
      // Recalculé plutôt que lu : `surprisePercent` manque parfois alors que
      // les deux chiffres sont là, et son signe dépend du signe de l'estimation.
      surprisePct: h.bpaEstime !== 0 ? ((h.bpaPublie - h.bpaEstime) / Math.abs(h.bpaEstime)) * 100 : null,
    }))
    .sort((a, b) => (a.finTrimestre < b.finTrimestre ? -1 : 1));
}

/**
 * Ratios instantanés d'un titre, normalisés.
 *
 * Tous les pourcentages sortent en points (13.09 pour 13,09 %) : Yahoo mélange
 * fractions et pourcentages selon les champs, et laisser filtrer cette
 * incohérence jusqu'aux filtres du screener produirait des comparaisons
 * silencieusement fausses.
 */
export function extraireRatios({ financialData, defaultKeyStatistics, summaryDetail, price, assetProfile, summaryProfile }) {
  const fd = financialData || {};
  const ks = defaultKeyStatistics || {};
  const sd = summaryDetail || {};

  return {
    nom: price?.longName || price?.shortName || null,
    devise: price?.currency || sd?.currency || null,
    // Devise des COMPTES, qui n'est pas toujours celle de la cotation :
    // STMicroelectronics cote en euros et publie en dollars. Rapporter des
    // rachats en dollars à une capitalisation en euros fausserait le rendement.
    deviseComptes: fd.financialCurrency || null,
    secteur: assetProfile?.sector || summaryProfile?.sector || null,
    industrie: assetProfile?.industry || summaryProfile?.industry || null,
    pays: assetProfile?.country || summaryProfile?.country || null,

    cours: brut(fd.currentPrice) ?? brut(price?.regularMarketPrice),
    capitalisation: brut(price?.marketCap) ?? brut(sd.marketCap),

    // Valorisation
    per: brut(sd.trailingPE),
    perForward: brut(ks.forwardPE) ?? brut(sd.forwardPE),
    peg: brut(ks.pegRatio),
    priceToBook: brut(ks.priceToBook),
    evEbitda: brut(ks.enterpriseToEbitda),
    bpaTrailing: brut(ks.trailingEps),
    bpaForward: brut(ks.forwardEps),

    // Rentabilité
    margeBrutePct: enPourcent(fd.grossMargins),
    margeOperationnellePct: enPourcent(fd.operatingMargins),
    margeNettePct: enPourcent(fd.profitMargins),
    roePct: enPourcent(fd.returnOnEquity),
    roaPct: enPourcent(fd.returnOnAssets),

    // Dividende
    rendementPct: enPourcent(sd.dividendYield) ?? enPourcent(sd.trailingAnnualDividendYield),
    dividendeParAction: brut(sd.dividendRate) ?? brut(sd.trailingAnnualDividendRate),
    payoutPct: enPourcent(sd.payoutRatio),

    // Solidité
    detteSurFondsPropresPct: brut(fd.debtToEquity),
    ratioLiquidite: brut(fd.currentRatio),
    detteTotale: brut(fd.totalDebt),
    ebitda: brut(fd.ebitda),
    fluxOperationnel: brut(fd.operatingCashflow),
    freeCashFlow: brut(fd.freeCashflow),

    // Marché
    beta: brut(ks.beta) ?? brut(sd.beta),
    plusHaut52s: brut(sd.fiftyTwoWeekHigh),
    plusBas52s: brut(sd.fiftyTwoWeekLow),
    volumeMoyen: brut(sd.averageVolume),

    // Consensus de place
    objectifCoursMoyen: brut(fd.targetMeanPrice),
    recommandation: fd.recommendationKey ?? null,
    nbAnalystes: brut(fd.numberOfAnalystOpinions),
  };
}

/** Position du cours dans sa fourchette annuelle, en pourcentage (0 = plus bas). */
export function positionDansFourchette({ cours, plusBas52s, plusHaut52s }) {
  if (cours == null || plusBas52s == null || plusHaut52s == null) return null;
  const amplitude = plusHaut52s - plusBas52s;
  if (amplitude <= 0) return null;
  return ((cours - plusBas52s) / amplitude) * 100;
}

const MODULES_RATIOS = ["price", "summaryDetail", "financialData", "defaultKeyStatistics", "assetProfile", "summaryProfile"];
const MODULES_COMPLETS = [...MODULES_RATIOS, "earningsTrend", "earningsHistory", "incomeStatementHistory"];

/** Ratios seuls — utilisé par le screener, qui en interroge des dizaines. */
export async function ratiosTitre(symbol) {
  const resultat = await appelSummary(symbol, MODULES_RATIOS);
  if (!resultat) return null;
  const ratios = extraireRatios(resultat);
  return { symbole: symbol, ...ratios, positionFourchettePct: positionDansFourchette(ratios) };
}

/** Fiche complète — ratios, historique annuel et consensus. */
export async function ficheComplete(symbol) {
  const [resultat, historique] = await Promise.all([
    appelSummary(symbol, MODULES_COMPLETS),
    historiqueAnnuel(symbol).catch(() => []),
  ]);
  if (!resultat) return null;

  const clotures = await coursParExercice(symbol, historique.map((e) => e.exercice)).catch(() => ({}));
  const ventes = chiffreAffairesParExercice(resultat.incomeStatementHistory);
  const historiqueValorise = historique.map((e) => ({
    ...completerExercice(e, ventes[e.exercice]),
    coursCloture: clotures[e.exercice] ?? null,
  }));

  const ratios = extraireRatios(resultat);
  return {
    symbole: symbol,
    ...ratios,
    positionFourchettePct: positionDansFourchette(ratios),
    historique: historiqueValorise,
    consensus: extraireConsensus(resultat.earningsTrend),
    surprises: extraireSurprises(resultat.earningsHistory),
  };
}
