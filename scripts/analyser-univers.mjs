/**
 * Relevé hebdomadaire du moteur d'analyse.
 *
 *   node scripts/analyser-univers.mjs            # SBF 120, small caps françaises, STOXX 600
 *   node scripts/analyser-univers.mjs sbf120     # une liste, pour un essai (n'écrit rien)
 *
 * Écrit `public/analyse/instantane.json` (mesures du jour), `precedent.json`
 * (relevé de comparaison) et `historique.json` (notes passées). Lancé chaque
 * dimanche par `.github/workflows/univers.yml` : ni PC allumé, ni clé, ni
 * abonnement.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { ficheComplete } from "../api/_lib/yahooFondamentaux.js";
import { ajouterReleve, choisirPrecedent, encoderAnalyse, refusDeReleve } from "../shared/analyse/instantane.js";
import { mesurer, verseDividende } from "../shared/analyse/mesures.js";
import { construireReference, couverture, noterTitre } from "../shared/analyse/notation.js";
import { DOSSIER_ANALYSE, dormir, lireCours, lireJson, lireListes, lireTaux, parLots } from "./lib/collecte.mjs";

const LISTES = ["sbf120", "fr-small", "stoxx600"];
const INDICE = "^STOXX";

async function lireValeur(symbole) {
  for (let essai = 0; essai < 3; essai++) {
    if (essai) await dormir(700 * 2 ** essai);
    try {
      const [fiche, serie] = await Promise.all([ficheComplete(symbole), lireCours(symbole)]);
      if (fiche?.historique?.length && serie.length) return { symbole, fiche, serie };
    } catch {
      /* on retente */
    }
  }
  return { symbole, fiche: null };
}

const demandees = process.argv.slice(2).filter((a) => !a.startsWith("-"));
const symboles = lireListes(demandees.length ? demandees : LISTES);
const serieIndice = await lireCours(INDICE);
if (!serieIndice.length) throw new Error(`Indice ${INDICE} illisible : aucun bêta ne serait calculé.`);

const lues = await parLots(symboles, lireValeur, {
  avancee: (n, total) => n % 100 < 4 && console.log(`  ${n}/${total}`),
});
const valables = lues.filter((v) => v.fiche);
const tauxDeChange = await lireTaux(valables.map((v) => v.fiche));

const titres = valables.map(({ symbole, fiche, serie }) => ({
  symbole,
  nom: fiche.nom,
  secteur: fiche.secteur,
  industrie: fiche.industrie,
  pays: fiche.pays,
  devise: fiche.devise,
  verse: verseDividende(fiche),
  mesures: mesurer({ fiche, serie, serieIndice, tauxDeChange }),
}));

const reference = construireReference(titres);
const notations = new Map(titres.map((t) => [t.symbole, noterTitre(t, reference)]));
const couvertureMoyenne = [...notations.values()].reduce((s, n) => s + couverture(n), 0) / titres.length;
const muettes = lues.filter((v) => !v.fiche).map((v) => v.symbole);
console.log(`${titres.length} valeurs notées, critères évaluables : ${(couvertureMoyenne * 100).toFixed(1)} %`);
if (muettes.length) console.log(`Sans réponse (${muettes.length}) : ${muettes.join(", ")}`);

const chemin = (nom) => join(DOSSIER_ANALYSE, nom);
const ancien = lireJson(chemin("instantane.json"));
const refus = refusDeReleve({ demandes: symboles.length, retenus: titres.length, couverture: couvertureMoyenne, precedents: demandees.length ? 0 : ancien?.nbTitres });
if (refus) {
  console.error(`Relevé refusé, l'ancien est conservé : ${refus}.`);
  process.exit(1);
}

if (demandees.length) {
  console.log("Essai sur une partie de l'univers : rien n'est écrit.");
} else {
  const genereLe = new Date().toISOString();
  const instantane = encoderAnalyse(titres, { genereLe, indice: INDICE, couverture: Number(couvertureMoyenne.toFixed(3)) });
  const historique = ajouterReleve(lireJson(chemin("historique.json")), genereLe.slice(0, 10), notations);
  const precedent = choisirPrecedent(lireJson(chemin("precedent.json")), ancien, genereLe);

  mkdirSync(DOSSIER_ANALYSE, { recursive: true });
  for (const [nom, contenu] of [["instantane.json", instantane], ["historique.json", historique], ["precedent.json", precedent]]) {
    if (!contenu) continue;
    const texte = JSON.stringify(contenu);
    writeFileSync(chemin(nom), texte);
    console.log(`  ${nom} : ${Math.round(texte.length / 1024)} Ko`);
  }
}
