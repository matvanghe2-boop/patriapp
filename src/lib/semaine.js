import { ordre } from "./ordre";
import { lireNombre } from "./finance";
import { evenementsAgenda } from "./agendaFinancier";
import { prochainesEcheances } from "./echeances";

/**
 * Le point du dimanche : ce que la semaine a changé, et ce qui arrive.
 *
 * Le briefing parle du jour. Ici, trois lectures de la semaine : la variation
 * du patrimoine, les dividendes encaissés, les dates des sept jours qui
 * viennent. Tout sort des données déjà sur l'appareil : module pur, aucune
 * requête.
 */

const decaler = (iso, jours) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + jours);
  return d.toISOString().slice(0, 10);
};

/** Le dimanche que l'on commente : aujourd'hui un dimanche, hier un lundi (pour qui n'ouvre pas le week-end). Sinon rien. */
export function dimancheDuPoint(aujourdhui) {
  const jour = new Date(`${aujourdhui}T12:00:00Z`).getUTCDay();
  if (jour === 0) return aujourdhui;
  return jour === 1 ? decaler(aujourdhui, -1) : null;
}

/**
 * @param {object} donnees  Relevés du patrimoine, journal, contrats, objectifs…
 * @param {string} dimanche Dernier jour de la semaine commentée.
 * @returns {{debut, fin, variation: null|{euros, pct, depuis}, dividendes: {total, lignes}, echeances: object[]}}
 */
export function pointDeLaSemaine(
  { historyPast = [], patrimoineNet = 0, operations = [], livrets = [], bourse = {}, contracts = [], objectifs = [], evenements = [], departement = null } = {},
  dimanche
) {
  const debut = decaler(dimanche, -6);
  const veille = decaler(dimanche, -7);

  // Le point de départ est le dernier relevé d'AVANT la semaine. Plus vieux de
  // dix jours, il compterait dans la semaine ce qui s'est passé avant elle.
  const releves = (historyPast || [])
    .filter((p) => p?.date && Number.isFinite(p.value))
    .sort((a, b) => ordre(a.date, b.date));
  const depart = releves.filter((p) => p.date <= veille).at(-1);
  // Arrivée : le relevé du dimanche s'il existe (lu le lundi), sinon la valeur du moment.
  const arrivee = releves.find((p) => p.date === dimanche)?.value ?? patrimoineNet;
  const variation =
    depart && depart.date >= decaler(veille, -10) && depart.value > 0
      ? { euros: arrivee - depart.value, pct: ((arrivee - depart.value) / depart.value) * 100, depuis: depart.date }
      : null;

  const lignes = (operations || [])
    .filter((op) => op?.type === "DIVIDENDE" && op.date >= debut && op.date <= dimanche)
    .map((op) => ({ id: op.id, actif: op.asset || op.ticker || "", montant: lireNombre(op.amount ?? op.montantNet) ?? 0 }))
    .filter((l) => l.montant > 0);

  // Les sept jours qui suivent le dimanche. L'agenda réunit livrets, impôts,
  // PEA, préavis des contrats et objectifs ; les rendez-vous de marché déjà
  // reçus s'y ajoutent.
  const lundi = decaler(dimanche, 1);
  const limite = decaler(dimanche, 7);
  const agenda = evenementsAgenda({ aujourdhui: lundi, departement, livrets, bourse, contracts, objectifs })
    .filter((e) => e.date <= limite)
    .map((e) => ({ id: e.id, date: e.date, texte: e.titre, estimee: !!e.estimee }));
  const marche = prochainesEcheances({ evenements }, { fenetreJours: 6, aujourdhui: lundi })
    .map((e) => ({ id: e.id, date: e.date, texte: e.libelle, estimee: false }));
  const echeances = [...agenda, ...marche].sort((a, b) => ordre(a.date, b.date));

  return { debut, fin: dimanche, variation, dividendes: { total: lignes.reduce((s, l) => s + l.montant, 0), lignes }, echeances };
}
