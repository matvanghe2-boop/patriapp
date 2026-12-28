/**
 * Ordre des résultats de recherche : les valeurs européennes d'abord.
 *
 * La source classe par popularité mondiale, donc américaine : « air » y donne
 * AAR Corp avant Airbus. Trois précautions évitent de tomber dans l'excès
 * inverse :
 *
 *  - une société américaine cotée aussi à Francfort ou à Vienne n'est pas une
 *    valeur européenne : c'est sa forme juridique (Inc., Corp.) qui le dit ;
 *  - une société ne remonte que sur sa place principale, sinon ses cotations
 *    secondaires remplissent la liste à elles seules ;
 *  - un ticker américain tapé en entier (« KO ») reste en tête, sauf si une
 *    européenne porte ce ticker ou si le mot est plutôt un nom de société
 *    européenne (« air »).
 */
import { PLACES } from "../../shared/eligibilitePea.js";

const MAX_RESULTATS = 10;
const HORS_EUROPE = new Set(["TO", "T", "HK", "AX"]);
/** Grandes places d'Europe. Les bourses régionales allemandes (`.F` compris) cotent le monde entier. */
const EUROPE = new Set(Object.keys(PLACES).filter((s) => !HORS_EUROPE.has(s) && s !== "F"));

const DERIVES = new Set(["OPTION", "FUTURE"]);
const FORME_EUROPE = /\b(sa|se|sca|nv|ag|kgaa|plc|spa|asa|oyj|ab|as|sgps|publ|aktiengesellschaft|societe europeenne|societe anonyme|ucits)\b/g;
const FORME_AILLEURS = /\b(inc|incorporated|corp|corporation|company|co|llc)$/;
const FORME_LIMITED = /\b(ltd|limited)$/;
/** Produits à levier ou à la baisse : jamais ce que cherche quelqu'un qui tape « tesla ». */
const LEVIER = /\b(leverage[ds]?|short|inverse|bull|bear|etp|\d+x)\b/;
/** Jetons et fonds identifiés par un simple numéro : après les vrais titres. */
const SECONDAIRE = /\b(tokenized|derivatives)\b/;

const suffixe = (symbole) => symbole.match(/\.([A-Z]+)$/)?.[1] ?? "";
const racine = (symbole) => symbole.replace(/\.[A-Z]+$/, "");

/** « L'Air Liquide S.A. » → « l air liquide sa ». */
const normaliser = (nom) =>
  String(nom || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[./]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const contientMot = (nom, mots) => ` ${nom.replace(FORME_EUROPE, " ").replace(/\s+/g, " ").trim()} `.includes(` ${mots} `);

/** @param {{symbol: string, name: string, type?: string}[]} resultats dans l'ordre de la source, doublons compris. */
export function classerResultats(requete, resultats) {
  const vus = new Set();
  const lignes = [];
  for (const r of resultats) {
    if (vus.has(r.symbol)) continue;
    vus.add(r.symbol);
    lignes.push({ r, nom: normaliser(r.name), place: suffixe(r.symbol), derive: DERIVES.has(r.type) });
  }

  const nomsAmericains = new Set(lignes.filter((l) => !l.place && !l.derive).map((l) => l.nom));
  const estEuropeenne = ({ nom, place, derive }) => {
    if (derive || !EUROPE.has(place) || FORME_AILLEURS.test(nom) || LEVIER.test(nom)) return false;
    if (FORME_LIMITED.test(nom) && place !== "L" && place !== "IR") return false;
    // Sans forme juridique (« Johnson & Johnson »), une cotation américaine du même nom tranche.
    return nom.search(FORME_EUROPE) >= 0 || !nomsAmericains.has(nom);
  };

  // Même nom, même place : deux catégories d'actions (Volkswagen ordinaire et préférentielle), à garder toutes deux.
  const placePrincipale = new Map();
  for (const l of lignes) {
    l.europe = estEuropeenne(l) && (placePrincipale.get(l.nom) ?? l.place) === l.place;
    if (l.europe) placePrincipale.set(l.nom, l.place);
  }

  const q = String(requete || "").trim().toUpperCase();
  const mots = normaliser(requete);
  const exacte = lignes.find((l) => l.r.symbol === q);
  const chercheUnNom =
    Boolean(mots) && lignes.some((l) => l.europe && l.r.type !== "ETF" && contientMot(l.nom, mots)) && !(exacte && contientMot(exacte.nom, mots));

  const rang = (l) => {
    if (l === exacte && (l.place || l.derive)) return 0;
    if (!chercheUnNom && l.europe && racine(l.r.symbol) === q) return 1;
    if (!chercheUnNom && l === exacte) return 2;
    if (l.europe) return 3;
    if (l.derive) return 6;
    if (SECONDAIRE.test(l.nom) || /^0P\d|\d{4}-USD$/.test(l.r.symbol)) return 5;
    return l.place && !HORS_EUROPE.has(l.place) ? 5 : 4;
  };
  return lignes
    .map((l) => [rang(l), l.r])
    .sort((a, b) => a[0] - b[0])
    .slice(0, MAX_RESULTATS)
    .map(([, r]) => r);
}
