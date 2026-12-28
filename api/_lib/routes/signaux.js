// GET /api/market?action=signaux&symbol=AI.PA&nom=Air%20Liquide
//
// Ce que les comptes ne disent pas : les opérations des dirigeants, les
// positions vendeuses publiées et la presse. Chaque source répond pour elle
// seule : { etat: "ok", … }, { etat: "horsPerimetre" } ou { etat: "panne",
// raison }. Une panne se voit donc à l'écran, au lieu de passer pour « rien à
// signaler ».

import { httpError } from "../http.js";
import { isValidSymbol, sanitizeQuery } from "../yahoo.js";
import { identiteParis, operationsDirigeants, positionsVendeuses, societePourPositions } from "../sources/amf.js";
import { actualitesDe } from "../sources/actualites.js";

const SOURCES = { identite: identiteParis, dirigeants: operationsDirigeants, positions: positionsVendeuses, presse: actualitesDe };

/** Raison courte et stable : jamais le message brut, qui peut porter une adresse. */
export const raisonDe = (e) => (e?.name === "TimeoutError" ? "délai dépassé" : /^HTTP \d{3}$/.test(e?.message) ? e.message : "réponse illisible");
export const essayer = (promesse) =>
  promesse.then((valeur) => ({ etat: "ok", ...valeur })).catch((e) => ({ etat: "panne", raison: raisonDe(e) }));

/** `sources` est injectable pour les tests. */
export async function rassemblerSignaux(symbole, nom, sources = SOURCES) {
  const presse = essayer(sources.presse(symbole, nom).then((articles) => ({ articles })));
  const societe = await sources.identite(symbole).then((s) => s ?? { etat: "horsPerimetre" }).catch((e) => ({ etat: "panne", raison: raisonDe(e) }));
  const suivie = societe.etat === "panne" ? null : societePourPositions(symbole, societe.etat ? null : societe);
  const [dirigeants, ventesADecouvert] = await Promise.all([
    societe.etat ? societe : essayer(sources.dirigeants(societe)),
    suivie ? essayer(sources.positions(suivie)) : societe,
  ]);
  return { symbole, luLe: new Date().toISOString(), dirigeants, ventesADecouvert, presse: await presse };
}

/** Une source en panne, ou des déclarations qui n'ont pas pu être lues. */
export const estIncomplet = ({ dirigeants, ventesADecouvert, presse }) =>
  dirigeants.illisibles > 0 || [dirigeants, ventesADecouvert, presse].some((s) => s.etat === "panne");

async function handler(req, res) {
  const symbole = String(req.query.symbol || "").trim().toUpperCase();
  if (!isValidSymbol(symbole)) throw httpError(400, "Paramètre `symbol` manquant ou invalide.");
  const nom = sanitizeQuery(req.query.nom, 60);
  const signaux = await rassemblerSignaux(symbole, nom);
  // Une réponse incomplète ne doit pas rester six heures dans le cache du CDN.
  if (estIncomplet(signaux)) res.setHeader("Cache-Control", "no-store");
  res.status(200).json(signaux);
}

export const options = { methods: ["GET"], limit: 30, windowMs: 60_000, sMaxAge: 6 * 3600 };

export { handler };
