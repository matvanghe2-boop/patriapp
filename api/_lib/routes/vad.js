// GET /api/market?action=vad&symbol=VU.PA
//
// Positions vendeuses publiées d'un titre, et leur évolution sur cinq ans. À
// part de `signaux`, qui lit aussi les déclarations des dirigeants et la presse :
// une fiche ouverte au clic n'a pas à les attendre.

import { httpError } from "../http.js";
import { isValidSymbol } from "../yahoo.js";
import { identiteParis, positionsVendeuses, societePourPositions } from "../sources/amf.js";
import { essayer, raisonDe } from "./signaux.js";

/** `sources` est injectable pour les tests. */
export async function lireVad(symbole, sources = { identite: identiteParis, positions: positionsVendeuses }) {
  try {
    const societe = societePourPositions(symbole, await sources.identite(symbole));
    return societe ? await essayer(sources.positions(societe)) : { etat: "horsPerimetre" };
  } catch (e) {
    return { etat: "panne", raison: raisonDe(e) };
  }
}

async function handler(req, res) {
  const symbole = String(req.query.symbol || "").trim().toUpperCase();
  if (!isValidSymbol(symbole)) throw httpError(400, "Paramètre `symbol` manquant ou invalide.");
  const vad = await lireVad(symbole);
  if (vad.etat === "panne") res.setHeader("Cache-Control", "no-store");
  res.status(200).json(vad);
}

export const options = { methods: ["GET"], limit: 60, windowMs: 60_000, sMaxAge: 6 * 3600 };

export { handler };
