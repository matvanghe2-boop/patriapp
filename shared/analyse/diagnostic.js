/**
 * Diagnostic : ce que disent les mesures, en phrases écrites par le code.
 *
 * Trois lectures. Les points forts et faibles viennent des rangs. Les
 * vigilances viennent de seuils absolus : un dividende versé à crédit reste un
 * problème, même si tout le secteur fait pareil. Les changements viennent de
 * deux relevés.
 *
 * Aucune phrase ne dit d'acheter, de vendre ou de garder, et
 * `diagnostic.test.js` le vérifie.
 */

import { critereParCle, familleParCle } from "./catalogue.js";
import { formaterMesure, nombreFr } from "./format.js";

export const RANG_FORT = 80;
export const RANG_FAIBLE = 20;
/** Sous cet écart, une note qui bouge ne dit rien : c'est l'ordre du bruit d'une semaine. */
export const ECART_NOTABLE = 8;

const evalues = (notation) => notation.flatMap((f) => f.criteres.filter((c) => c.etat === "evalue").map((c) => ({ ...c, famille: f.cle })));

const DIVIDENDE_FRAGILE = new Set(["payoutPct", "couvertureDividende"]);

/**
 * Les critères les mieux et les moins bien classés, `limite` au plus par côté.
 * Un rendement élevé cesse d'être un point fort quand une vigilance dit que le
 * dividende n'est pas couvert : il annonce alors plutôt sa baisse.
 */
export function pointsSaillants(notation, limite = 4, alertes = []) {
  const fragile = alertes.some((a) => DIVIDENDE_FRAGILE.has(a.cle));
  const tous = evalues(notation).filter((c) => !(fragile && c.cle === "rendementPct" && c.rang >= 50));
  return {
    forts: tous.filter((c) => c.rang >= RANG_FORT).sort((a, b) => b.rang - a.rang).slice(0, limite),
    faibles: tous.filter((c) => c.rang <= RANG_FAIBLE).sort((a, b) => a.rang - b.rang).slice(0, limite),
  };
}

/** « mieux que 87 % des comparables » : le rang dit en clair, 99 % au plus. */
export const direRang = (rang) => {
  const part = (p) => `${nombreFr(Math.min(99, p))} % des comparables`;
  return rang >= 50 ? `mieux que ${part(rang)}` : `moins bien que ${part(100 - rang)}`;
};

/**
 * Seuils absolus. `gravite` 2 : le modèle ou la comptabilité dit « danger » ;
 * 1 : à surveiller.
 */
const VIGILANCES = [
  // Services collectifs et télécoms : bilans lourds par nature, le seuil d'Altman y sonne presque toujours.
  { cle: "altman", gravite: 2, si: (m, s) => m.altman < 1.1 && s !== "Utilities" && s !== "Communication Services", dire: (v) => `Le score d'Altman (${v}) est dans la zone de danger, sous 1,1 : le bilan ressemble à celui de sociétés qui ont fait défaut.` },
  { cle: "couvertureInterets", gravite: 2, si: (m) => m.couvertureInterets < 1.5, dire: (v, m) => m.couvertureInterets <= 0
    ? "L'activité perd de l'argent avant même de payer les intérêts de la dette."
    : `Le résultat ne vaut que ${v} les intérêts de la dette : une baisse d'activité suffirait à les rendre lourds.` },
  { cle: "detteNetteSurEbitda", gravite: 1, si: (m, s) => m.detteNetteSurEbitda > 4 && s !== "Real Estate" && s !== "Utilities", dire: (v) => `La dette nette représente ${v} l'EBITDA, au-delà des 4× où les prêteurs deviennent exigeants.` },
  { cle: "beneish", gravite: 1, si: (m) => m.beneish > -1.78, dire: (v) => `L'indice de Beneish (${v}) dépasse −1,78, seuil où les comptes ressemblent à des comptes embellis. Une forte croissance ou un rachat suffit à l'expliquer : à vérifier dans le rapport annuel.` },
  { cle: "conversionTresorerie", gravite: 1, si: (m) => m.conversionTresorerie < 0.7, dire: (v) => `Le bénéfice ne se transforme en trésorerie qu'à hauteur de ${v} sur trois ans.` },
  { cle: "couvertureDividende", gravite: 1, si: (m) => m.couvertureDividende < 1, dire: (v, m) => m.couvertureDividende <= 0
    ? "Un dividende est versé alors que la trésorerie libre est négative : il vient de la dette ou des réserves."
    : `La trésorerie libre ne couvre pas le dividende (${v}) : la différence vient de la dette ou des réserves.` },
  { cle: "payoutPct", gravite: 1, si: (m) => m.payoutPct > 100, dire: (v) => `Le dividende dépasse le bénéfice (${v} versés).` },
  { cle: "revisionBpaPct", gravite: 1, si: (m) => m.revisionBpaPct < -10, dire: (v) => `Les analystes ont abaissé leur prévision de bénéfice de l'année (${v} en 90 jours).` },
  { cle: "variationActionsPct", gravite: 1, si: (m) => m.variationActionsPct > 5, dire: (v) => `Le nombre d'actions augmente vite (${v}) : chaque action représente une part plus petite.` },
  {
    cle: "croissanceImplicitePct", gravite: 1,
    si: (m) => m.croissanceImplicitePct > 12 && Number.isFinite(m.croissanceCaPct) && m.croissanceImplicitePct > m.croissanceCaPct + 8,
    dire: (v, m) => `Le cours suppose que la trésorerie grandisse de ${v} pendant dix ans, alors que les ventes ont évolué de ${formaterMesure(critereParCle("croissanceCaPct"), m.croissanceCaPct)}.`,
  },
];

export function vigilances({ mesures = {}, secteur = null, notation = [] }) {
  // Un critère sans objet pour ce secteur ne déclenche rien, même calculé.
  const applicables = new Set(evalues(notation).map((c) => c.cle));
  return VIGILANCES.filter((v) => applicables.has(v.cle) && Number.isFinite(mesures[v.cle]) && v.si(mesures, secteur))
    .map((v) => ({ cle: v.cle, gravite: v.gravite, texte: v.dire(formaterMesure(critereParCle(v.cle), mesures[v.cle]), mesures) }))
    .sort((a, b) => b.gravite - a.gravite);
}

/**
 * Ce qui a bougé entre deux notations d'une même valeur : les familles dont la
 * note a changé d'au moins `ECART_NOTABLE`, et le critère qui l'explique le plus.
 */
export function comparerNotations(avant, apres) {
  if (!avant?.length || !apres?.length) return [];
  const sorties = [];
  for (const f of apres) {
    const f0 = avant.find((x) => x.cle === f.cle);
    if (f.note == null || f0?.note == null) continue;
    const ecart = f.note - f0.note;
    if (Math.abs(ecart) < ECART_NOTABLE) continue;
    const moteur = f.criteres
      .map((c) => ({ apres: c, avant: f0.criteres.find((x) => x.cle === c.cle) }))
      .filter((p) => p.apres.rang != null && p.avant?.rang != null)
      .map((p) => ({ cle: p.apres.cle, de: p.avant.valeur, vers: p.apres.valeur, ecart: p.apres.rang - p.avant.rang }))
      .filter((m) => Math.sign(m.ecart) === Math.sign(ecart))
      .sort((a, b) => Math.abs(b.ecart) - Math.abs(a.ecart))[0];
    sorties.push({ famille: f.cle, de: f0.note, vers: f.note, ecart, moteur: moteur ?? null });
  }
  return sorties.sort((a, b) => Math.abs(b.ecart) - Math.abs(a.ecart));
}

/** Phrase d'un changement : « Prix : 62 → 45. Surtout : valeur d'entreprise / EBITDA, 9,1× → 12,3×. » */
export function direChangement({ famille, de, vers, moteur }) {
  const debut = `${familleParCle(famille).libelle} : ${nombreFr(de)} → ${nombreFr(vers)}.`;
  if (!moteur) return debut;
  const c = critereParCle(moteur.cle);
  return `${debut} Surtout : ${c.libelle.charAt(0).toLowerCase()}${c.libelle.slice(1)}, ${formaterMesure(c, moteur.de)} → ${formaterMesure(c, moteur.vers)}.`;
}
