import { valeurPosition } from "./finance";
import { secteurDe, NON_CLASSE } from "./sectors";
import { compositionDe, poidsSectorielsIndice, poidsPaysIndice } from "./compositionEtf";
import { repartitionCaDe, partsDuChiffreAffaires, repartirSelon, zoneDuPays } from "./chiffreAffairesZones";
import { placeDuTicker } from "../../shared/eligibilitePea.js";

/**
 * Exposition réelle du portefeuille : par secteur et par pays, ETF décomposés.
 *
 * Une ligne d'action est exposée à UN secteur et UN pays. Un ETF dont l'indice
 * est au catalogue (voir compositionEtf.js) est exposé à tous ceux de son
 * indice, au prorata publié : sa valeur est donc découpée en autant de
 * « parts » qu'il y a de secteurs ou de pays dans la fiche de l'indice.
 *
 * Tout ce qui calcule une répartition passe par ici — santé, treemap,
 * Screener — pour qu'un même portefeuille donne la même réponse partout.
 */

/** Fonds, ETF, OPCVM : jamais rangés d'après leur place de cotation. */
export const estFonds = (position) => /etf|fonds|fund|opcvm|sicav/i.test(String(position?.type || ""));

/**
 * Parts sectorielles.
 * @returns {Array<{ticker, nom, secteur, valeur, etf: null | {indice, date, source, part}}>}
 */
export function partsSectorielles(positions = [], manuels = {}) {
  const parts = [];
  for (const p of positions || []) {
    const valeur = valeurPosition(p);
    if (!(valeur > 0)) continue;
    const ticker = String(p.ticker || "").toUpperCase();
    const nom = p.name || p.ticker;
    const composition = compositionDe(ticker);
    if (composition) {
      for (const [secteur, part] of poidsSectorielsIndice(composition)) {
        parts.push({
          ticker,
          nom,
          secteur,
          valeur: valeur * part,
          etf: { indice: composition.indice, date: composition.date, source: composition.source, part },
        });
      }
    } else {
      parts.push({ ticker, nom, secteur: secteurDe({ ticker }, manuels), valeur, etf: null });
    }
  }
  return parts;
}

/** Valeur par secteur, triée de la plus grosse à la plus petite. */
export function valeurParSecteur(positions = [], manuels = {}) {
  const parSecteur = new Map();
  for (const part of partsSectorielles(positions, manuels)) {
    parSecteur.set(part.secteur, (parSecteur.get(part.secteur) || 0) + part.valeur);
  }
  return [...parSecteur.entries()].sort((a, b) => b[1] - a[1]);
}

/**
 * Poids par secteur, en % de la valeur totale — même forme que
 * `poidsSectoriels` du Screener, qu'il remplace.
 */
export function poidsParSecteur(positions = [], manuels = {}) {
  const entrees = valeurParSecteur(positions, manuels);
  const total = entrees.reduce((s, [, v]) => s + v, 0);
  if (total <= 0) return {};
  return Object.fromEntries(entrees.map(([s, v]) => [s, (v / total) * 100]));
}

/**
 * Libellés des blocs agrégés que les fiches d'indice ne détaillent pas — un
 * reste, pas un pays.
 */
export const PAYS_AGREGES = ["Autres pays développés", "Autres pays"];
export const estPaysAgrege = (nom) => PAYS_AGREGES.includes(nom);

/**
 * Parts géographiques.
 *
 * D'où vient le pays, dans cet ordre :
 *  - « indice » : la fiche de l'indice que réplique l'ETF ;
 *  - « fiche »  : le pays enregistré sur la ligne ;
 *  - « cotation » : déduit de la place de cotation (suffixe du ticker). Juste
 *    dans l'immense majorité des cas, mais pas toujours — Stellantis, société
 *    néerlandaise, se négocie à Paris. L'écran dit quelle part en relève.
 *
 * Un fonds hors catalogue n'est JAMAIS rangé d'après sa place de cotation :
 * un ETF monde coté à Paris n'est pas un placement français. Il reste inconnu.
 */
export function partsGeographiques(positions = []) {
  const parts = [];
  let inconnu = 0;
  let total = 0;
  for (const p of positions || []) {
    const valeur = valeurPosition(p);
    if (!(valeur > 0)) continue;
    total += valeur;
    const ticker = String(p.ticker || "").toUpperCase();
    const composition = compositionDe(ticker);
    if (composition) {
      for (const [pays, part] of poidsPaysIndice(composition)) {
        parts.push({ ticker, pays, valeur: valeur * part, origine: "indice" });
      }
      continue;
    }
    const enregistre = p.pays || p.country || null;
    if (enregistre) {
      parts.push({ ticker, pays: enregistre, valeur, origine: "fiche" });
      continue;
    }
    const place = estFonds(p) ? null : placeDuTicker(ticker);
    if (place?.pays) {
      parts.push({ ticker, pays: place.pays, valeur, origine: "cotation" });
      continue;
    }
    inconnu += valeur;
  }
  return { parts, inconnu, total };
}

/**
 * Parts par ZONE, d'après le chiffre d'affaires quand il est publié.
 *
 * D'où vient la zone, dans cet ordre :
 *  - « chiffre d'affaires » : la répartition publiée par la société (voir
 *    chiffreAffairesZones.js) ;
 *  - « siège » : pour un ETF au catalogue, le pays des sociétés de son indice.
 *    Les fiches d'indice ne publient pas de chiffre d'affaires par zone : c'est
 *    le mieux qu'on sache, et l'écran le dit ;
 *  - « fiche », puis « cotation » : comme `partsGeographiques`.
 *
 * Toute part a une `zone`. Quand la source en regroupe plusieurs (« EMEA »,
 * « Autres pays »), la ligne est répartie selon la clé du catalogue et marquée
 * `estimee` ; `estimations` cite chacune de ces lignes avec sa base. Un pays
 * qu'aucune zone ne connaît rejoint l'inconnu, au lieu d'être rangé au hasard.
 */
export function partsParZone(positions = []) {
  const parts = [];
  const estimations = new Map();
  let inconnu = 0;
  let total = 0;
  const situer = (ticker, pays, valeur, origine) => {
    const zone = zoneDuPays(pays);
    if (zone) parts.push({ ticker, zone, valeur, origine });
    else inconnu += valeur;
  };
  const citer = (nom, libelle, { base, urlBase }, valeur) => {
    const cle = `${nom} · ${libelle}`;
    estimations.set(cle, { nom, libelle, base, url: urlBase, valeur: (estimations.get(cle)?.valeur || 0) + valeur });
  };
  for (const p of positions || []) {
    const valeur = valeurPosition(p);
    if (!(valeur > 0)) continue;
    total += valeur;
    const ticker = String(p.ticker || "").toUpperCase();

    const repartition = repartitionCaDe(ticker);
    if (repartition) {
      for (const { part, ...ou } of partsDuChiffreAffaires(repartition)) {
        parts.push({ ticker, ...ou, valeur: valeur * part, origine: "chiffre d'affaires" });
      }
      const ventes = repartition.lignes.reduce((s, l) => s + l.montant, 0);
      for (const l of repartition.lignes) if (l.cle) citer(repartition.societe, l.libelle, l, (valeur * l.montant) / ventes);
      continue;
    }
    const composition = compositionDe(ticker);
    if (composition) {
      for (const [pays, part] of poidsPaysIndice(composition)) {
        if (!estPaysAgrege(pays)) {
          situer(ticker, pays, valeur * part, "siège");
          continue;
        }
        for (const [zone, v] of repartirSelon(composition.reste.cle, valeur * part)) {
          parts.push({ ticker, zone, valeur: v, origine: "siège", estimee: true });
        }
        citer(composition.indice, pays, composition.reste, valeur * part);
      }
      continue;
    }
    const enregistre = p.pays || p.country || null;
    if (enregistre) {
      situer(ticker, enregistre, valeur, "fiche");
      continue;
    }
    const place = estFonds(p) ? null : placeDuTicker(ticker);
    if (place?.pays) {
      situer(ticker, place.pays, valeur, "cotation");
      continue;
    }
    inconnu += valeur;
  }
  return { parts, inconnu, total, estimations: [...estimations.values()] };
}

export { NON_CLASSE };
