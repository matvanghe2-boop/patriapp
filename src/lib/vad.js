/**
 * Positions vendeuses (« VAD ») d'un titre : ce que des fonds ont déclaré
 * parier à la baisse, d'après l'AMF. Seul le symbole part.
 */

const JOUR = 86_400_000;
const recus = new Map();

/** L'AMF ne publie que pour Paris : inutile de l'interroger pour le reste. */
export const coteAParis = (symbole) => /^[A-Z0-9]{1,8}\.PA$/i.test(String(symbole || ""));

async function demander(symbole) {
  try {
    const res = await fetch(`/api/market?${new URLSearchParams({ action: "vad", symbol: symbole })}`);
    const corps = await res.json().catch(() => null);
    return res.ok && corps?.etat ? corps : { etat: "panne", raison: `HTTP ${res.status}` };
  } catch {
    return { etat: "panne", raison: "connexion impossible" };
  }
}

/** Une bonne réponse sert toute la visite ; une panne se redemande à la prochaine ouverture. */
export async function chargerVad(symbole) {
  if (!coteAParis(symbole)) return { etat: "horsPerimetre" };
  const cle = symbole.toUpperCase();
  if (!recus.has(cle)) recus.set(cle, demander(cle));
  const reponse = await recus.get(cle);
  if (reponse.etat === "panne") recus.delete(cle);
  return reponse;
}

/** Un point par jour : le survol tombe ainsi toujours sur le palier en vigueur ce jour-là. */
export function serieQuotidienne({ paliers }, jours, maintenant = Date.now()) {
  const fin = Math.floor(maintenant / JOUR);
  const serie = [];
  let i = 0;
  for (let j = fin - jours; j <= fin; j++) {
    const date = new Date(j * JOUR).toISOString().slice(0, 10);
    while (i + 1 < paliers.length && paliers[i + 1][0] <= date) i++;
    const [, pct, fonds] = paliers[i];
    serie.push({ date, pct, fonds });
  }
  return serie;
}

/** Premiers du mois à pas régulier : tous sur un an, un sur quatre sur trois ans, janvier au-delà. */
export function debutsDeMois(dates) {
  const pas = dates.length <= 400 ? 1 : dates.length <= 1200 ? 4 : 12;
  return dates.filter((d) => d.endsWith("-01") && (Number(d.slice(5, 7)) - 1) % pas === 0);
}

export const plusHaut = (serie) =>
  serie.reduce((max, p) => (p.pct > max.pct ? { date: p.date, pct: p.pct } : max), { date: serie[0].date, pct: serie[0].pct });
