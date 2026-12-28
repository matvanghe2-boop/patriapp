/** Lectures communes aux scripts du moteur d'analyse : cours quotidiens et taux de change. */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { YF_HEADERS, fetchJson } from "../../api/_lib/yahoo.js";
import { deviseDeCompte } from "../../shared/analyse/mesures.js";

export const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

/** Clôtures d'une valeur, avec le cours ajusté des dividendes. `[]` si la source se tait. */
export async function lireCours(symbole, { periode = "5y", pas = "1d", tentatives = 3 } = {}) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbole)}?range=${periode}&interval=${pas}&events=div,splits`;
  for (let essai = 0; essai < tentatives; essai++) {
    if (essai) await dormir(500 * 2 ** essai);
    try {
      const r = (await fetchJson(url, { headers: YF_HEADERS, timeoutMs: 15_000 }))?.chart?.result?.[0];
      const close = r?.indicators?.quote?.[0]?.close;
      if (!r?.timestamp || !close) continue;
      const ajuste = r.indicators.adjclose?.[0]?.adjclose ?? [];
      return r.timestamp
        .map((t, i) => ({ date: new Date(t * 1000).toISOString().slice(0, 10), close: close[i], adjClose: ajuste[i] ?? null }))
        .filter((p) => p.close != null);
    } catch {
      /* on retente */
    }
  }
  return [];
}

/**
 * Taux de change dont ces fiches ont besoin : devise des comptes vers devise de
 * cotation. Rend une fonction `(de, vers) → taux | null`.
 */
export async function lireTaux(fiches) {
  const paires = new Set();
  for (const f of fiches) {
    const [de, vers] = [deviseDeCompte(f.deviseComptes), deviseDeCompte(f.devise)];
    if (de && vers && de !== vers) paires.add(`${de}${vers}`);
  }
  const taux = new Map();
  for (const paire of paires) {
    const dernier = (await lireCours(`${paire}=X`, { periode: "5d" })).at(-1)?.close;
    if (dernier > 0) taux.set(paire, dernier);
  }
  return (de, vers) => taux.get(`${de}${vers}`) ?? null;
}

const RACINE = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const DOSSIER_ANALYSE = join(RACINE, "public", "analyse");

/** Symboles des listes demandées, sans doublon. */
export function lireListes(cles) {
  const symboles = cles.flatMap((cle) =>
    readFileSync(join(RACINE, "data", "listes", `${cle}.txt`), "utf8").split(/\r?\n/).map((l) => l.trim().toUpperCase())
  );
  return [...new Set(symboles.filter((l) => l && !l.startsWith("#")))];
}

export function lireJson(chemin) {
  try {
    return JSON.parse(readFileSync(chemin, "utf8"));
  } catch {
    return null;
  }
}

/** Traite une liste par petits lots espacés : Yahoo répond du vide quand on le brusque. */
export async function parLots(liste, traiter, { taille = 4, pauseMs = 200, avancee = () => {} } = {}) {
  const sorties = [];
  for (let i = 0; i < liste.length; i += taille) {
    sorties.push(...(await Promise.all(liste.slice(i, i + taille).map(traiter))));
    avancee(Math.min(i + taille, liste.length), liste.length);
    await dormir(pauseMs);
  }
  return sorties;
}
