/**
 * Part des critères évaluables sur 24 valeurs fixes, avec les champs demandés à
 * Yahoo avant le moteur d'analyse, puis avec ceux d'aujourd'hui.
 *
 *   node scripts/couverture-analyse.mjs [--detail]
 */
import { ficheComplete } from "../api/_lib/yahooFondamentaux.js";
import { mesurer, verseDividende } from "../shared/analyse/mesures.js";
import { construireReference, couverture, noterTitre } from "../shared/analyse/notation.js";
import { critereParCle } from "../shared/analyse/catalogue.js";
import { formaterMesure } from "../shared/analyse/format.js";
import { lireCours, lireTaux } from "./lib/collecte.mjs";

const VALEURS = (
  "MC.PA AIR.PA BNP.PA TTE.PA VU.PA ALTA.PA URW.PA LR.PA SAP.DE SIE.DE ASML.AS ADYEN.AS " +
  "NESN.SW NOVO-B.CO ENEL.MI SAN.MC AZN.L HSBA.L VOLV-B.ST EQNR.OL AAPL MSFT KO JPM"
).split(" ");
const AJOUTES = [
  "EBIT", "TaxRateForCalcs", "InvestedCapital", "InterestExpense", "RetainedEarnings", "TotalLiabilitiesNetMinorityInterest",
  "CashCashEquivalentsAndShortTermInvestments", "CashAndCashEquivalents", "NetDebt", "AccountsReceivable", "NetPPE",
  "ReconciledDepreciation", "SellingGeneralAndAdministration", "OperatingRevenue", "NormalizedEBITDA",
  "DilutedNIAvailtoComStockholders",
  // Séries vidées par Yahoo : absentes avant, comblées depuis par `completerExercice`.
  "TotalRevenue", "EBITDA", "DilutedEPS",
];

/** La même fiche, telle qu'elle arrivait avant : sans les nouvelles séries ni les révisions. */
function ancienne(fiche) {
  const historique = fiche.historique.map((e) => Object.fromEntries(Object.entries(e).filter(([cle]) => !AJOUTES.includes(cle))));
  const sans = (a) => (a ? { ...a, bpaIlYA90Jours: null } : a);
  return { ...fiche, historique, consensus: { anneeEnCours: sans(fiche.consensus?.anneeEnCours), anneeSuivante: sans(fiche.consensus?.anneeSuivante) } };
}

const fiches = [];
for (let i = 0; i < VALEURS.length; i += 4) {
  fiches.push(...(await Promise.all(VALEURS.slice(i, i + 4).map(async (s) => ({ s, fiche: await ficheComplete(s), serie: await lireCours(s) })))));
}
const lues = fiches.filter((f) => f.fiche);
const [indice, taux] = await Promise.all([lireCours("^STOXX"), lireTaux(lues.map((f) => f.fiche))]);

function bilan(transformer) {
  const titres = lues.map(({ s, fiche, serie }) => {
    const f = transformer(fiche);
    return { symbole: s, secteur: f.secteur, verse: verseDividende(f), mesures: mesurer({ fiche: f, serie, serieIndice: indice, tauxDeChange: taux }) };
  });
  const reference = construireReference(titres);
  return titres.map((t) => ({ ...t, notation: noterTitre(t, reference) }));
}
const moyenne = (l) => l.reduce((s, t) => s + couverture(t.notation), 0) / l.length;
const [avant, apres] = [bilan(ancienne), bilan((f) => f)];
console.log(`${lues.length}/${VALEURS.length} valeurs lues`);
console.log(`Critères évaluables : ${(moyenne(avant) * 100).toFixed(1)} % avant, ${(moyenne(apres) * 100).toFixed(1)} % après`);

if (process.argv.includes("--detail")) {
  for (const t of apres) {
    const manque = t.notation.flatMap((f) => f.criteres.filter((c) => c.etat === "nonEvaluable").map((c) => c.cle));
    console.log(`\n${t.symbole} (${t.secteur}) ${(couverture(t.notation) * 100).toFixed(0)} %${manque.length ? ` ; manque : ${manque.join(", ")}` : ""}`);
    console.log("  " + Object.entries(t.mesures).filter(([, v]) => v != null).map(([cle, v]) => `${cle}=${formaterMesure(critereParCle(cle), v)}`).join("  "));
  }
}
