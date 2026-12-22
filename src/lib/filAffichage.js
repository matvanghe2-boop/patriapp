/** Présentation commune aux fils d'actualité : celui d'une valeur et celui de toutes les lignes. */

// Mêmes familles de couleurs que le calendrier : vert pour les dividendes,
// bleu pour les résultats et le chiffre d'affaires, violet pour les
// assemblées, gris pour le reste.
const TONS = {
  Dividende: { point: "bg-emerald-400", texte: "text-emerald-300" },
  Résultats: { point: "bg-sky-400", texte: "text-sky-300" },
  "Chiffre d'affaires": { point: "bg-cyan-400", texte: "text-cyan-300" },
  "Assemblée Générale": { point: "bg-violet-400", texte: "text-violet-300" },
  Communication: { point: "bg-slate-400", texte: "text-slate-300" },
};
export const tonDe = (type) => TONS[type] || TONS.Communication;

export const SOURCES = {
  yahoo: "Yahoo Finance",
  "sec-edgar": "SEC EDGAR",
  "info-financiere": "info-financiere.gouv.fr",
};

const FORMAT_JOUR = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });
const FORMAT_MOIS = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });
const enDate = (iso) => new Date(`${iso}T00:00:00Z`);
export const jour = (iso) => FORMAT_JOUR.format(enDate(iso));
const mois = (iso) => {
  const texte = FORMAT_MOIS.format(enDate(iso));
  return texte.charAt(0).toUpperCase() + texte.slice(1);
};
export const dateLongue = (iso) => enDate(iso).toLocaleDateString("fr-FR", { timeZone: "UTC" });

/** Annonces regroupées par mois, dans l'ordre du fil. */
export function parMois(annonces) {
  const groupes = [];
  for (const a of annonces) {
    const cle = a.date.slice(0, 7);
    const dernier = groupes[groupes.length - 1];
    if (dernier?.cle === cle) dernier.annonces.push(a);
    else groupes.push({ cle, libelle: mois(a.date), annonces: [a] });
  }
  return groupes;
}
