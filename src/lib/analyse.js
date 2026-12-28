/**
 * Moteur d'analyse, côté navigateur : charger le relevé, situer chaque ligne.
 *
 * Le relevé couvre tout l'univers européen et se télécharge comme un fichier
 * statique : aucune requête ne dit quelles valeurs sont détenues. Pour une
 * valeur absente de cet univers, seul son symbole part, vers les mêmes routes
 * que la fiche de Marché. Quantités, prix d'achat et poids restent ici.
 */

import { comparerNotations, vigilances } from "../../shared/analyse/diagnostic.js";
import { VERSION_ANALYSE, decoderAnalyse, historiqueDe } from "../../shared/analyse/instantane.js";
import { mesurer, verseDividende } from "../../shared/analyse/mesures.js";
import { construireReference, couverture, noterTitre } from "../../shared/analyse/notation.js";
import { fetchFundamentals, fetchHistory, fetchTauxChange } from "./api";
import { estFonds } from "./exposition";
import { valeurPosition } from "./finance";

const INDICE = "^STOXX";

/** Vite et Vercel peuvent rendre la page d'accueil avec un statut 200 : seule la forme du contenu compte. */
async function lireFichier(nom) {
  try {
    // Hors ligne, le service worker rend la copie gardée : un nouveau format change l'adresse.
    const r = await fetch(`/analyse/${nom}.json?v=${VERSION_ANALYSE}`);
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}

const releve = (corps) => {
  const titres = decoderAnalyse(corps);
  return titres.length
    ? { genereLe: corps.genereLe ?? null, titres: new Map(titres.map((t) => [t.symbole, t])), reference: construireReference(titres) }
    : null;
};

/** Le relevé est hebdomadaire : plus vieux que deux semaines, la tâche qui le refait est sans doute en panne. */
const PERIME_MS = 15 * 86_400_000;

let chargement = null;

/** Le relevé, sa comparaison, l'historique et l'essai. Gardé pour la session, sauf échec. */
export function chargerAnalyse(maintenant = Date.now()) {
  chargement ??= (async () => {
    const [actuel, precedent, historique, essai] = await Promise.all(["instantane", "precedent", "historique", "essai"].map(lireFichier));
    const lu = releve(actuel);
    if (!lu) throw new Error("Relevé d'analyse indisponible.");
    // Gardés à des moments différents, les fichiers peuvent dater de deux semaines différentes.
    const avant = releve(precedent);
    const comparable = avant?.genereLe && lu.genereLe && avant.genereLe < lu.genereLe;
    return { ...lu, precedent: comparable ? avant : null, perime: maintenant - Date.parse(lu.genereLe) > PERIME_MS, historique: historique?.version === VERSION_ANALYSE ? historique : null, essai: essai?.version === 1 ? essai : null };
  })();
  chargement.catch(() => {
    chargement = null;
  });
  return chargement;
}

export function _oublierAnalyse() {
  chargement = null;
}

/** Dossier complet d'une valeur dont on a les mesures. */
export function assemblerDossier(titre, analyse) {
  const notation = noterTitre(titre, analyse.reference);
  const alertes = vigilances({ ...titre, notation });
  const t0 = analyse.precedent?.titres.get(titre.symbole);
  const avant = t0 ? noterTitre(t0, analyse.precedent.reference) : null;
  const alertesAvant = new Set(t0 ? vigilances({ ...t0, notation: avant }).map((v) => v.cle) : []);
  return {
    titre,
    notation,
    couverture: couverture(notation),
    alertes: alertes.map((v) => ({ ...v, nouvelle: Boolean(t0) && !alertesAvant.has(v.cle) })),
    changements: comparerNotations(avant, notation),
    compareAu: t0 ? analyse.precedent.genereLe : null,
    historique: historiqueDe(analyse.historique, titre.symbole),
  };
}

/** `null` si la valeur n'est pas dans l'univers du relevé. */
export function dossierDuReleve(symbole, analyse) {
  const titre = analyse?.titres.get(String(symbole ?? "").toUpperCase());
  return titre ? { ...assemblerDossier(titre, analyse), date: analyse.genereLe, horsUnivers: false } : null;
}

/**
 * Une valeur hors de l'univers, notée ici même face aux sociétés du relevé.
 * Le même code que la collecte : seul le moment change.
 */
export async function dossierHorsUnivers(symbole, analyse) {
  const [fiche, series] = await Promise.all([fetchFundamentals(symbole), fetchHistory([symbole, INDICE], "5y", "1d").catch(() => [])]);
  if (!fiche?.historique?.length) throw new Error("Aucun compte publié pour cette valeur.");
  const taux = new Map([["EUR", 1]]);
  for (const t of await fetchTauxChange([fiche.devise, fiche.deviseComptes].map((d) => (d === "GBp" ? "GBP" : d))).catch(() => [])) {
    if (t.ok) taux.set(t.devise, t.versEuro);
  }
  const serie = (s) => series.find((x) => x?.ok && x.symbol === s)?.series ?? [];
  const titre = {
    symbole, nom: fiche.nom, secteur: fiche.secteur, industrie: fiche.industrie, verse: verseDividende(fiche),
    mesures: mesurer({
      fiche, serie: serie(symbole), serieIndice: serie(INDICE),
      tauxDeChange: (de, vers) => (taux.has(de) && taux.has(vers) ? taux.get(de) / taux.get(vers) : null),
    }),
  };
  return { ...assemblerDossier(titre, analyse), date: new Date().toISOString(), horsUnivers: true };
}

/** Les lignes détenues, une par symbole, rangées selon ce que le moteur peut en dire. */
export function rangerLignes(positions = [], analyse) {
  const sortie = { societes: [], horsUnivers: [], fonds: [], ignorees: [] };
  const vus = new Map();
  for (const p of positions) {
    if (!(Number(p.quantity) > 0)) continue; // ligne soldée
    const symbole = String(p.ticker ?? "").trim().toUpperCase();
    const valeur = valeurPosition(p);
    if (!symbole || !(valeur > 0)) {
      sortie.ignorees.push(p.name || symbole || "Ligne sans nom");
      continue;
    }
    // Le même titre sur deux enveloppes : un seul dossier, les deux valeurs dans son poids.
    if (vus.has(symbole)) {
      vus.get(symbole).valeur += valeur;
      continue;
    }
    const ligne = { symbole, nom: p.name || symbole, position: p, valeur };
    if (estFonds(p)) sortie.fonds.push(ligne);
    else {
      const dossier = dossierDuReleve(symbole, analyse);
      if (dossier) ligne.dossier = dossier;
      (dossier ? sortie.societes : sortie.horsUnivers).push(ligne);
    }
    vus.set(symbole, ligne);
  }
  return sortie;
}

/** Note moyenne des sociétés détenues, pondérée par leur poids : calculée sur l'appareil. */
export function profilPondere(lignes) {
  if (lignes.length < 2) return null;
  const poids = new Map();
  for (const l of lignes) {
    const v = l.valeur;
    for (const f of l.dossier.notation) {
      if (f.note == null) continue;
      const c = poids.get(f.cle) ?? [0, 0];
      poids.set(f.cle, [c[0] + v * f.note, c[1] + v]);
    }
  }
  return lignes[0].dossier.notation.map((f) => ({ cle: f.cle, note: poids.has(f.cle) ? poids.get(f.cle)[0] / poids.get(f.cle)[1] : null }));
}
