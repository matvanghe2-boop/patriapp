// Fonction serverless Vercel — GET /api/search?q=...
// Recherche un produit (action/ETF) par ticker, ISIN ou nom.
// Exécutée côté serveur pour éviter les soucis de CORS côté navigateur.

import { httpError, cached } from "../http.js";
import { fetchJson, sanitizeQuery } from "../yahoo.js";
import { classerResultats } from "../classementRecherche.js";

const CACHE_MS = 5 * 60_000;

/**
 * La source répond selon le pays annoncé, et un seul ne suffit pas : réglée sur
 * les États-Unis, « air » ne donne ni Airbus ni Air Liquide ; réglée sur la
 * France, elle oublie des fonds américains. Un seul des deux suffit à répondre.
 */
const REGLAGES = ["&region=FR&lang=fr-FR", ""];

async function interroger(q, reglage) {
  const url = `https://query2.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=8&newsCount=0${reglage}`;
  const data = await fetchJson(url);
  return (data.quotes || [])
    .filter((item) => item.symbol)
    .map((item) => ({
      symbol: item.symbol,
      // Le nom long porte la forme juridique, qui sert au classement ; le court s'affiche.
      name: item.longname || item.shortname || item.symbol,
      nomCourt: item.shortname || item.longname || item.symbol,
      exchange: item.exchDisp || item.exchange || "",
      type: item.quoteType || "",
    }));
}

async function handler(req, res) {
  const q = sanitizeQuery(req.query.q);
  if (q.length < 1) throw httpError(400, "Paramètre `q` manquant.");

  const results = await cached(`search:${q.toLowerCase()}`, CACHE_MS, async () => {
    const lots = await Promise.allSettled(REGLAGES.map((reglage) => interroger(q, reglage)));
    const recus = lots.filter((l) => l.status === "fulfilled");
    if (!recus.length) throw lots[0].reason;
    return classerResultats(q, recus.flatMap((l) => l.value)).map((r) => ({
      symbol: r.symbol,
      name: r.nomCourt,
      exchange: r.exchange,
      type: r.type,
    }));
  });

  res.status(200).json(results);
}

// La recherche part à chaque frappe côté client (avec debounce) : la limite
// est plus haute que sur les autres endpoints, mais le cache absorbe
// l'essentiel des requêtes répétées.
export const options = { methods: ["GET"], limit: 90, windowMs: 60_000, sMaxAge: 300 };

export { handler };
