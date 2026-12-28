/**
 * Titres de presse d'une valeur, par le flux RSS public de Yahoo Finance, déjà
 * source des cours de Patrium. Seuls le titre, la date et le lien sont repris.
 *
 * Écarté : Google Actualités, dont le flux réserve l'usage à un lecteur
 * personnel et interdit les autres ; GDELT, qui refuse dès le premier appel.
 */

import { cached } from "../http.js";
import { YF_HEADERS } from "../yahoo.js";

const DELAI_MS = 7000;
const ENTITES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

const texteBrut = (s) =>
  String(s ?? "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (tout, nom) => ENTITES[nom.toLowerCase()] ?? tout)
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();

const sansAccent = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Mots trop communs pour reconnaître une société dans un titre. */
const MOTS_VIDES = new Set(["groupe", "group", "societe", "company", "corporation", "holding", "holdings", "international", "france", "bank", "banque", "banco", "compagnie", "koninklijke", "the", "and", "des", "les"]);

/** Premiers mots que se partagent des sociétés différentes : Air Liquide et Air France, Société Générale et General Motors. */
const MOTS_PARTAGES = new Set(["air", "general", "generale", "credit", "saint", "deutsche", "union", "electricite", "national", "nationale", "nouvelle", "american", "united", "first", "standard", "royal", "new", "euro"]);

const motsDe = (texte) => sansAccent(texte).split(/[^a-z0-9]+/).filter(Boolean);

/** Ce qui désigne la société dans un titre : son premier mot fort, avec son voisin s'il est partagé. */
export function motifDuNom(nom) {
  const mots = motsDe(nom).filter((m) => m.length >= 3);
  const i = mots.findIndex((m) => !MOTS_VIDES.has(m));
  if (i < 0) return "";
  if (!MOTS_PARTAGES.has(mots[i])) return mots[i];
  return mots[i - 1] === "societe" ? `societe ${mots[i]}` : mots.slice(i, i + 2).join(" ");
}

/**
 * L'article parle-t-il de la société ? Le flux d'une petite valeur est
 * complété par des dépêches sans rapport. Le motif du nom doit figurer dans le
 * titre, en entier ou en préfixe (« Vusion » pour « VusionGroup »).
 */
export function concerne(titre, nom) {
  const motif = motifDuNom(nom);
  if (!motif) return false;
  const mots = motsDe(titre);
  if (motif.includes(" ")) return ` ${mots.join(" ")} `.includes(` ${motif} `);
  return mots.some((mot) => mot === motif || (mot.length >= 5 && motif.startsWith(mot)));
}

/**
 * Avis obligatoires, publiés chaque semaine et sans rien à en apprendre :
 * rachats d'actions, nombre de droits de vote, mise à disposition de documents.
 */
const AVIS = /actions propres|droits de vote|nombre total d|mise [àa] disposition|contrat de liquidit|rachat d.actions? du|transactions sur (?:ses )?(?:actions|cci)/i;

export function lireFlux(xml, nom, limite = 8) {
  const vus = new Set();
  return [...String(xml ?? "").matchAll(/<item\b[\s\S]*?<\/item>/gi)]
    .map(([item]) => {
      const champ = (balise) => texteBrut(item.match(new RegExp(`<${balise}\\b[^>]*>([\\s\\S]*?)</${balise}>`, "i"))?.[1]);
      const ms = Date.parse(champ("pubDate"));
      return { titre: champ("title").slice(0, 200), lien: champ("link"), date: Number.isNaN(ms) ? null : new Date(ms).toISOString().slice(0, 10) };
    })
    .filter((a) => a.titre && a.date && /^https:\/\//.test(a.lien) && concerne(a.titre, nom) && !AVIS.test(a.titre))
    .filter((a) => !vus.has(a.titre) && vus.add(a.titre))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, limite);
}

export async function actualitesDe(symbole, nom) {
  return cached(`presse:${symbole}`, 2 * 3_600_000, async () => {
    const url = `https://feeds.finance.yahoo.com/rss/2.0/headline?s=${encodeURIComponent(symbole)}&region=FR&lang=fr-FR`;
    const r = await fetch(url, { headers: YF_HEADERS, signal: AbortSignal.timeout(DELAI_MS) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const xml = await r.text();
    if (!/<rss\b/i.test(xml)) throw new Error("flux illisible");
    return lireFlux(xml, nom);
  });
}
