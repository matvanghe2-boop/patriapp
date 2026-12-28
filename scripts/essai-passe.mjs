/**
 * Essai des notes sur le passé.
 *
 *   node scripts/essai-passe.mjs            # tout, puis écrit public/analyse/essai.json
 *   node scripts/essai-passe.mjs europe     # un seul volet, pour préparer le cache
 *   node scripts/essai-passe.mjs etats-unis
 *
 * Deux volets, parce qu'aucune source gratuite ne couvre tout :
 *  - EUROPE, dix ans de cours quotidiens : familles Tendance et Stabilité ;
 *  - ÉTATS-UNIS, comptes déposés à la SEC depuis 2010 : les autres familles.
 *    Yahoo ne donne que quatre exercices, trop peu pour juger une note.
 *
 * Les mêmes fonctions que la notation réelle sont appelées (`mesuresDeComptes`,
 * `mesuresDeCours`, `noterTitre`) : on éprouve ce que l'écran affiche.
 *
 * Contre la triche involontaire : les comptes d'un exercice clos en décembre ne
 * servent qu'à partir de fin juin suivant, et l'échantillon américain est
 * choisi sur la taille de 2012, pas sur celle d'aujourd'hui. Reste un biais
 * qu'aucune source gratuite ne permet d'effacer : les sociétés disparues
 * manquent. Il est écrit dans le résultat, donc à l'écran.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { YF_HEADERS, fetchJson, getYahooSession } from "../api/_lib/yahoo.js";
import { CRITERES, FAMILLES, familleParCle } from "../shared/analyse/catalogue.js";
import { bilanTrimestres, correlationDeRang, ecartQuintiles, verdict } from "../shared/analyse/essai.js";
import { mesuresDeComptes, mesuresDeCours, perteMaximale, preparerSerie } from "../shared/analyse/mesures.js";
import { construireReference, noterTitre } from "../shared/analyse/notation.js";
import { DOSSIER_ANALYSE, dormir, lireCours, lireListes, parLots } from "./lib/collecte.mjs";

const CACHE = join("node_modules", ".cache", "analyse-essai");
mkdirSync(CACHE, { recursive: true });

/** Un téléchargement déjà fait n'est pas refait : l'essai se relance en quelques secondes. */
async function enCache(nom, produire) {
  const chemin = join(CACHE, `${nom.replace(/[^\w.-]/g, "_")}.json`);
  if (existsSync(chemin)) return JSON.parse(readFileSync(chemin, "utf8"));
  const valeur = await produire();
  writeFileSync(chemin, JSON.stringify(valeur));
  return valeur;
}

const finsDeTrimestre = (de, a) => {
  const dates = [];
  for (let an = Number(de.slice(0, 4)); an <= Number(a.slice(0, 4)); an++) for (const j of ["03-31", "06-30", "09-30", "12-31"]) dates.push(`${an}-${j}`);
  return dates.filter((d) => d >= de && d <= a);
};
/** Indice du dernier point à cette date ou avant ; −1 s'il a plus de 40 jours. */
function dernierAvant(serie, date) {
  let [bas, haut] = [0, serie.length - 1];
  while (bas <= haut) {
    const m = (bas + haut) >> 1;
    if (serie[m].date <= date) bas = m + 1;
    else haut = m - 1;
  }
  return haut >= 0 && (new Date(date) - new Date(serie[haut].date)) / 86_400_000 <= 40 ? haut : -1;
}
/** Rendement du trimestre, dividendes compris, borné : une seule valeur ne doit pas faire une moyenne. */
function rendement(serie, de, a) {
  const [i, j] = [dernierAvant(serie, de), dernierAvant(serie, a)];
  return i < 0 || j < 0 ? null : Math.min(2, serie[j].prix / serie[i].prix - 1);
}

/** Corrélation et écart de quintiles d'un trimestre, pour chaque famille et chaque critère. */
function noterTrimestre(lignes, familles) {
  const reference = construireReference(lignes);
  const notees = lignes.map((l) => ({ ...l, notation: noterTitre(l, reference) }));
  const sortie = {};
  const poser = (cle, lire) => {
    const p = notees.map((l) => [lire(l.notation), l.rendement]).filter(([n, r]) => n != null && r != null);
    if (p.length < 60) return;
    const [x, y] = [p.map((q) => q[0]), p.map((q) => q[1])];
    sortie[cle] = { ic: correlationDeRang(x, y), ecart: ecartQuintiles(x, y), n: p.length };
  };
  for (const cle of familles) {
    poser(cle, (nt) => nt.find((f) => f.cle === cle).note);
    for (const c of CRITERES.filter((c) => c.famille === cle)) poser(`c:${c.cle}`, (nt) => nt.find((f) => f.cle === cle).criteres.find((x) => x.cle === c.cle).rang);
  }
  return sortie;
}

function resumer(parTrimestre, cle) {
  const l = parTrimestre.map((t) => t[cle]).filter(Boolean);
  const bilan = bilanTrimestres(l.map((x) => x.ic));
  const ecart = bilanTrimestres(l.map((x) => x.ecart));
  if (!bilan) return { verdict: "nonTeste" };
  const arrondi = (v, d) => Number(v.toFixed(d));
  return {
    verdict: verdict(bilan, ecart?.moyenne), lien: arrondi(bilan.moyenne, 3), t: arrondi(bilan.t, 1), partPositive: arrondi(bilan.partPositive, 2),
    trimestres: bilan.trimestres, ecartAnnuelPct: ecart ? arrondi(ecart.moyenne * 400, 1) : null, societes: Math.round(l.reduce((s, x) => s + x.n, 0) / l.length),
  };
}

// ─── Europe ──────────────────────────────────────────────────────────────────

async function essaiEurope() {
  const symboles = lireListes(["sbf120", "fr-small", "stoxx600"]);
  const series = await enCache("europe", async () => {
    const lues = await parLots(symboles, async (s) => [s, (await lireCours(s, { periode: "10y" })).map((p) => [p.date, p.close, p.adjClose])], {
      taille: 6, pauseMs: 100, avancee: (n, t) => n % 120 < 6 && console.log(`  cours Europe ${n}/${t}`),
    });
    return Object.fromEntries(lues.filter(([, s]) => s.length > 300));
  });
  const enPoints = (l) => l.map(([date, close, adjClose]) => ({ date, close, adjClose }));
  const indice = preparerSerie(await enCache("indice", () => lireCours("^STOXX", { periode: "10y" })));
  const pretes = Object.entries(series).map(([symbole, l]) => [symbole, preparerSerie(enPoints(l))]);
  const dates = finsDeTrimestre("2018-12-31", new Date().toISOString().slice(0, 10));
  const trimestres = [];
  for (let k = 0; k + 1 < dates.length; k++) {
    const iIndice = dernierAvant(indice, dates[k]);
    const extraitIndice = indice.slice(Math.max(0, iIndice - 560), iIndice + 1);
    const lignes = [];
    for (const [symbole, serie] of pretes) {
      const i = dernierAvant(serie, dates[k]);
      if (i < 252) continue;
      const extrait = serie.slice(Math.max(0, i - 780), i + 1).map((p) => ({ ...p, adjClose: p.prix }));
      lignes.push({ symbole, secteur: null, verse: true, mesures: mesuresDeCours(extrait, extraitIndice), rendement: rendement(serie, dates[k], dates[k + 1]) });
    }
    trimestres.push(noterTrimestre(lignes, ["tendance", "risque"]));
  }
  return { trimestres, de: dates[0], a: dates.at(-1), societes: pretes.length };
}

// ─── États-Unis ──────────────────────────────────────────────────────────────

/** Ligne de comptes (nom Yahoo) → concepts SEC, par ordre de préférence. */
const FLUX = {
  TotalRevenue: ["Revenues", "RevenueFromContractWithCustomerExcludingAssessedTax", "SalesRevenueNet", "RevenueFromContractWithCustomerIncludingAssessedTax"],
  CostOfRevenue: ["CostOfRevenue", "CostOfGoodsAndServicesSold", "CostOfGoodsSold"],
  GrossProfit: ["GrossProfit"], EBIT: ["OperatingIncomeLoss"], NetIncome: ["NetIncomeLoss"],
  OperatingCashFlow: ["NetCashProvidedByUsedInOperatingActivities"], Investissements: ["PaymentsToAcquirePropertyPlantAndEquipment"],
  ReconciledDepreciation: ["DepreciationDepletionAndAmortization", "DepreciationAndAmortization", "DepreciationAmortizationAndAccretionNet"],
  InterestExpense: ["InterestExpense", "InterestPaidNet"], SellingGeneralAndAdministration: ["SellingGeneralAndAdministrativeExpense"],
  Dividendes: ["PaymentsOfDividendsCommonStock", "PaymentsOfDividends"],
};
const BILAN = {
  TotalAssets: ["Assets"], CurrentAssets: ["AssetsCurrent"], CurrentLiabilities: ["LiabilitiesCurrent"], StockholdersEquity: ["StockholdersEquity"],
  TotalLiabilitiesNetMinorityInterest: ["Liabilities"], CashAndCashEquivalents: ["CashAndCashEquivalentsAtCarryingValue"],
  LongTermDebt: ["LongTermDebtNoncurrent", "LongTermDebt"], DetteCourte: ["LongTermDebtCurrent", "DebtCurrent"],
  RetainedEarnings: ["RetainedEarningsAccumulatedDeficit"], AccountsReceivable: ["AccountsReceivableNetCurrent"], NetPPE: ["PropertyPlantAndEquipmentNet"],
};
const ACTIONS = "WeightedAverageNumberOfDilutedSharesOutstanding";
/**
 * Bénéfice par action publié. Il sert de contrôle : McDonald's dépose « 716,7 »
 * actions, en oubliant les millions, et sa capitalisation tombait à zéro.
 */
const BPA = "EarningsPerShareDiluted";
const PREMIER_EXERCICE = 2010;
const SOCIETES = 700;

/** La SEC demande un en-tête d'identification : un nom d'outil neutre, sans rien de personnel. */
const lireSec = (url) => fetchJson(url, { headers: { "User-Agent": "analyse-boursiere/1.0", Accept: "application/json" }, timeoutMs: 30_000 });

/** Un concept, un exercice, toutes les sociétés : { cik: [valeur, année du dépôt] }. */
const cadre = (concept, unite, periode) =>
  enCache(`sec-${concept}-${periode}`, async () => {
    for (let essai = 0; essai < 3; essai++) {
      try {
        const r = await lireSec(`https://data.sec.gov/api/xbrl/frames/us-gaap/${concept}/${unite}/${periode}.json`);
        // Exercices clos fin décembre seulement : la date à laquelle on « savait » est alors la même pour tous.
        return Object.fromEntries(r.data.filter((d) => /-12-(2[5-9]|3[01])$/.test(d.end)).map((d) => [d.cik, [d.val, 2000 + Number(d.accn.slice(11, 13))]]));
      } catch (e) {
        if (/404/.test(e.message)) return {};
        await dormir(1500 * (essai + 1));
      }
    }
    throw new Error(`SEC illisible : ${concept} ${periode}`);
  });

async function lireComptesSec(dernier) {
  const taches = [];
  for (let an = PREMIER_EXERCICE; an <= dernier; an++) {
    for (const [ligne, concepts] of Object.entries(FLUX)) concepts.forEach((c, rang) => taches.push({ an, ligne, rang, c, u: "USD", p: `CY${an}` }));
    for (const [ligne, concepts] of Object.entries(BILAN)) concepts.forEach((c, rang) => taches.push({ an, ligne, rang, c, u: "USD", p: `CY${an}Q4I` }));
    taches.push({ an, ligne: "Actions", rang: 0, c: ACTIONS, u: "shares", p: `CY${an}` }, { an, ligne: "Bpa", rang: 0, c: BPA, u: "USD-per-shares", p: `CY${an}` });
  }
  // La SEC admet dix requêtes par seconde : quatre à la fois, avec une pause.
  const cadres = await parLots(taches, async (t) => ({ ...t, d: await cadre(t.c, t.u, t.p) }), { taille: 4, pauseMs: 120, avancee: (n, t) => n % 80 < 4 && console.log(`  SEC ${n}/${t}`) });
  const comptes = new Map();
  for (const { an, ligne, d } of cadres.sort((a, b) => a.rang - b.rang)) {
    for (const [cik, v] of Object.entries(d)) {
      if (!comptes.has(cik)) comptes.set(cik, {});
      const e = (comptes.get(cik)[an] ??= {});
      e[ligne] ??= v;
    }
  }
  return comptes;
}

const mensuel = (symbole) =>
  enCache(`us-${symbole}`, async () => {
    for (let essai = 0; essai < 3; essai++) {
      try {
        const r = (await fetchJson(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbole)}?period1=1230768000&period2=${Math.floor(Date.now() / 1000)}&interval=1mo&events=splits`, { headers: YF_HEADERS, timeoutMs: 15_000 })).chart.result[0];
        const jour = (t) => new Date(t * 1000).toISOString().slice(0, 10);
        // Yahoo date un mois par son premier jour ; la clôture est celle du dernier.
        const fin = (t) => { const d = new Date(t * 1000 + 5 * 86_400_000); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).toISOString().slice(0, 10); };
        const c = r.indicators.quote[0].close, a = r.indicators.adjclose[0].adjclose;
        return { cours: r.timestamp.map((t, i) => [fin(t), c[i], a[i]]).filter((p) => p[1] > 0), divisions: Object.values(r.events?.splits ?? {}).map((s) => [jour(s.date), s.numerator / s.denominator]) };
      } catch { await dormir(600 * (essai + 1)); }
    }
    return { cours: [], divisions: [] };
  });

async function essaiEtatsUnis() {
  const aujourdhui = new Date().toISOString().slice(0, 10);
  const dernier = Number(aujourdhui.slice(0, 4)) - 1;
  const comptes = await lireComptesSec(dernier);
  const tickers = await enCache("sec-tickers", () => lireSec("https://www.sec.gov/files/company_tickers.json"));
  const parCik = new Map();
  for (const t of Object.values(tickers)) if (!parCik.has(String(t.cik_str))) parCik.set(String(t.cik_str), t.ticker);
  // Taille connue en 2012. Sans actif courant : banques, assurances et foncières, dont les comptes se lisent autrement.
  const retenues = [...comptes].filter(([cik, e]) => parCik.has(cik) && e[2012]?.TotalAssets && e[2012]?.CurrentAssets)
    .sort((a, b) => b[1][2012].TotalAssets[0] - a[1][2012].TotalAssets[0]).slice(0, SOCIETES);

  const session = await getYahooSession();
  const secteur = (s) => enCache(`secteur-${s}`, async () => {
    const r = await fetchJson(`https://query2.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(s)}?modules=assetProfile&crumb=${encodeURIComponent(session.crumb)}`, { headers: { ...YF_HEADERS, Cookie: session.cookie }, timeoutMs: 12_000 }).catch(() => null);
    return r?.quoteSummary?.result?.[0]?.assetProfile?.sector ?? null;
  });
  const societes = (await parLots(retenues, async ([cik, e]) => {
    const s = parCik.get(cik);
    const [prix, sect] = await Promise.all([mensuel(s), secteur(s)]);
    return { symbole: s, secteur: sect, exercices: e, divisions: prix.divisions, serie: preparerSerie(prix.cours.map(([date, close, adjClose]) => ({ date, close, adjClose }))) };
  }, { taille: 6, pauseMs: 100, avancee: (n, t) => n % 120 < 6 && console.log(`  États-Unis ${n}/${t}`) })).filter((s) => s.serie.length > 24);

  /** Nombre d'actions ramené aux titres d'aujourd'hui, comme les cours de Yahoo. */
  const actions = (s, { Actions, Bpa, NetIncome } = {}) => {
    if (!Actions || !Bpa?.[0] || !NetIncome) return null;
    const [n, depot] = Actions;
    const rapport = NetIncome[0] / n / Bpa[0];
    if (!(rapport > 0.7 && rapport < 1.4)) return null;
    if (s.divisions.some(([d]) => Number(d.slice(0, 4)) === depot)) return null; // avant ou après la division ? indécidable
    return s.divisions.filter(([d]) => Number(d.slice(0, 4)) > depot).reduce((v, [, k]) => v * k, n);
  };
  const exercice = (s, an) => {
    const b = s.exercices[an];
    if (!b?.TotalAssets) return null;
    const v = (cle) => b[cle]?.[0] ?? null;
    const titres = actions(s, b);
    const dette = v("LongTermDebt") == null && v("DetteCourte") == null ? null : (v("LongTermDebt") ?? 0) + (v("DetteCourte") ?? 0);
    const i = dernierAvant(s.serie, `${an}-12-31`);
    const e = {
      exercice: `${an}-12-31`, ...Object.fromEntries([...Object.keys(FLUX), ...Object.keys(BILAN)].map((cle) => [cle, v(cle)])),
      TotalDebt: dette, OrdinarySharesNumber: titres, DilutedEPS: titres && v("NetIncome") != null ? v("NetIncome") / titres : null, coursCloture: i < 0 ? null : s.serie[i].close,
    };
    e.GrossProfit ??= e.TotalRevenue != null && e.CostOfRevenue != null ? e.TotalRevenue - e.CostOfRevenue : null;
    e.EBITDA = e.EBIT != null && e.ReconciledDepreciation != null ? e.EBIT + e.ReconciledDepreciation : null;
    e.FreeCashFlow = e.OperatingCashFlow != null && e.Investissements != null ? e.OperatingCashFlow - e.Investissements : null;
    e.InvestedCapital = e.StockholdersEquity != null ? e.StockholdersEquity + (dette ?? 0) : null;
    e.CashDividendsPaid = e.Dividendes == null ? null : -e.Dividendes;
    e.TotalLiabilitiesNetMinorityInterest ??= e.StockholdersEquity != null ? e.TotalAssets - e.StockholdersEquity : null;
    return e;
  };

  /**
   * Tendance et Stabilité rejouées ici sur des clôtures mensuelles. L'univers
   * européen est celui d'aujourd'hui : une société qui a beaucoup monté y est
   * entrée pour cela, ce qui flatte la Tendance. Cet échantillon-ci, choisi sur
   * la taille de 2012, n'a pas ce défaut.
   */
  const coursMensuels = (serie, i) => {
    const an = serie.slice(i - 11, i + 1).map((p) => p.close);
    const dixMois = an.slice(-10);
    const [min, max] = [Math.min(...an), Math.max(...an)];
    const r = serie.slice(i - 23, i + 1).map((p, k, l) => (k ? p.prix / l[k - 1].prix - 1 : null)).slice(1);
    const m = r.reduce((a, b) => a + b, 0) / r.length;
    return {
      momentumPct: (serie[i - 1].prix / serie[i - 12].prix - 1) * 100,
      ecartMoyenne200Pct: (an.at(-1) / (dixMois.reduce((a, b) => a + b, 0) / 10) - 1) * 100,
      positionAnnuellePct: max > min ? ((an.at(-1) - min) / (max - min)) * 100 : null,
      volatilitePct: Math.sqrt(r.reduce((a, b) => a + (b - m) ** 2, 0) / (r.length - 1)) * Math.sqrt(12) * 100,
      perteMaxPct: perteMaximale(serie.slice(Math.max(0, i - 35), i + 1).map((p) => p.prix)),
    };
  };

  const dates = finsDeTrimestre("2013-06-30", aujourdhui);
  const trimestres = [];
  for (let k = 0; k + 1 < dates.length; k++) {
    // Comptes de l'exercice Y utilisables de fin juin Y+1 à fin mars Y+2.
    const an = Number(dates[k].slice(0, 4)) - (dates[k].slice(5) >= "06-30" ? 1 : 2);
    const lignes = [];
    for (const s of societes) {
      const i = dernierAvant(s.serie, dates[k]);
      const historique = [an - 3, an - 2, an - 1, an].map((a) => exercice(s, a)).filter(Boolean);
      if (i < 0 || historique.at(-1)?.exercice !== `${an}-12-31`) continue;
      const cours = s.serie[i].close;
      const dernierE = historique.at(-1);
      const capitalisation = dernierE.OrdinarySharesNumber ? cours * dernierE.OrdinarySharesNumber : null;
      const fiche = { cours, capitalisation, devise: "USD", deviseComptes: "USD", historique, rendementPct: capitalisation && dernierE.Dividendes > 0 ? (dernierE.Dividendes / capitalisation) * 100 : 0 };
      lignes.push({ symbole: s.symbole, secteur: s.secteur, verse: fiche.rendementPct > 0, capitalisation, mesures: { ...mesuresDeComptes(fiche), ...(i >= 24 ? coursMensuels(s.serie, i) : {}) }, rendement: rendement(s.serie, dates[k], dates[k + 1]) });
    }
    if (k === dates.length - 3) {
      const cap = (s) => ((lignes.find((l) => l.symbole === s)?.capitalisation ?? NaN) / 1e9).toFixed(0);
      console.log(`  contrôle des capitalisations au ${dates[k]}, en milliards : KO ${cap("KO")}, GOOGL ${cap("GOOGL")}, AMZN ${cap("AMZN")}, XOM ${cap("XOM")}, MCD ${cap("MCD")}`);
    }
    trimestres.push(noterTrimestre(lignes, FAMILLES.map((f) => f.cle)));
  }
  return { trimestres, de: dates[0], a: dates.at(-1), societes: societes.length };
}

// ─── Résultat ────────────────────────────────────────────────────────────────

const volet = process.argv[2];
const [europe, etatsUnis] = await Promise.all([volet !== "etats-unis" ? essaiEurope() : null, volet !== "europe" ? essaiEtatsUnis() : null]);
const resultatDe = (cleFamille) => {
  const surCours = ["tendance", "risque"].includes(cleFamille);
  const v = surCours ? europe : etatsUnis;
  if (!v) return null;
  const principal = resumer(v.trimestres, cleFamille);
  const criteres = Object.fromEntries(CRITERES.filter((c) => c.famille === cleFamille).map((c) => [c.cle, resumer(v.trimestres, `c:${c.cle}`)]));
  if (!surCours || !etatsUnis) return { ...principal, zone: surCours ? "Europe" : "États-Unis", criteres };
  // Deux échantillons disponibles : « démontré » demande les deux.
  const contre = { ...resumer(etatsUnis.trimestres, cleFamille), zone: "États-Unis" };
  const accord = principal.verdict === contre.verdict;
  return { ...principal, verdict: accord ? principal.verdict : "nonDemontre", zone: "Europe", contreEssai: contre, criteres };
};
const familles = Object.fromEntries(FAMILLES.map((f) => [f.cle, resultatDe(f.cle)]).filter(([, r]) => r));
for (const [cle, f] of Object.entries(familles)) {
  console.log(`\n${familleParCle(cle).libelle.padEnd(12)} ${f.verdict.padEnd(12)} lien ${f.lien} t ${f.t} positifs ${f.partPositive} écart/an ${f.ecartAnnuelPct} pts (${f.trimestres} trimestres, ${f.societes} sociétés)`);
  if (f.contreEssai) console.log(`   contre-essai ${f.contreEssai.zone} : lien ${f.contreEssai.lien} t ${f.contreEssai.t} écart/an ${f.contreEssai.ecartAnnuelPct}`);
  for (const [c, r] of Object.entries(f.criteres)) console.log(`   ${c.padEnd(26)} ${r.verdict.padEnd(12)} lien ${r.lien ?? "—"} t ${r.t ?? "—"} écart/an ${r.ecartAnnuelPct ?? "—"}`);
}
if (volet) {
  console.log("\nUn seul volet : rien n'est écrit.");
} else {
  const volets = { europe: { de: europe.de, a: europe.a, societes: europe.societes }, etatsUnis: { de: etatsUnis.de, a: etatsUnis.a, societes: etatsUnis.societes } };
  writeFileSync(join(DOSSIER_ANALYSE, "essai.json"), JSON.stringify({ version: 1, genereLe: aujourdhuiIso(), volets, familles }));
  console.log("\nessai.json écrit.");
}
function aujourdhuiIso() {
  return new Date().toISOString().slice(0, 10);
}
