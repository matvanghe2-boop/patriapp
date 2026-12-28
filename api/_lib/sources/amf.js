/**
 * Deux jeux publics de l'Autorité des marchés financiers, gratuits et sans clé :
 *
 *  - les opérations des dirigeants et de leurs proches sur les titres de leur
 *    société (base BDIF), une notification PDF par opération ;
 *  - les positions vendeuses nettes d'au moins 0,5 % du capital (data.gouv.fr).
 *
 * Seules les sociétés cotées à Paris sont couvertes : pour les autres, l'AMF
 * n'est pas le régulateur, et la réponse le dit au lieu de rendre une liste vide.
 *
 * LES NOMS DES PERSONNES NE SORTENT PAS D'ICI. Les notifications sont
 * publiques, mais l'analyse a besoin de savoir qu'un administrateur a acheté,
 * pas lequel. La fonction, le montant et le lien vers le document suffisent.
 */

import { cached } from "../http.js";
import { lireTextePdf } from "../pdf.js";
import { mnemonique } from "./infoFinanciere.js";

const BDIF = "https://bdif.amf-france.org/back/api/v1";
const POSITIONS = "https://www.data.gouv.fr/api/1/datasets/r/c2539d1c-8531-4937-9cba-3bd8e9786cc5";
const REGISTRE =
  "https://www.info-financiere.gouv.fr/api/explore/v2.1/catalog/datasets/flux-amf-new-prod/records";

const JOUR = 86_400_000;
const DELAI_MS = 9000;
const TAILLE_MAX_PDF = 1024 * 1024;
/** Notifications lues par société : au-delà, seules les plus récentes comptent. */
export const NOTIFICATIONS_LUES = 16;
/**
 * Une position publiée se redéclare à chaque dixième de point. Inchangée
 * depuis un an et demi, elle est presque toujours restée « ouverte » par oubli
 * (le fichier en contient depuis 2014).
 */
const AGE_MAX_POSITION_JOURS = 548;
/** Profondeur de la courbe : cinq ans, années bissextiles comprises. */
const HISTORIQUE_JOURS = 1826;

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

async function lire(url, entetes = {}) {
  const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0", ...entetes }, signal: AbortSignal.timeout(DELAI_MS) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r;
}

const nombre = (brut) => {
  const n = Number(String(brut ?? "").replace(/[\s\u00a0\u202f]/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
};

/** « 22 décembre 2026 » → « 2026-12-22 ». */
export function dateFrancaise(texte) {
  const m = String(texte ?? "").normalize("NFC").toLowerCase().match(/(\d{1,2})(?:er)?\s+([a-zûéè]+)\s+(\d{4})/);
  const mois = m ? MOIS.indexOf(m[2]) + 1 : 0;
  return mois ? `${m[3]}-${String(mois).padStart(2, "0")}-${m[1].padStart(2, "0")}` : null;
}

/**
 * La fonction de la personne, sans son nom.
 *   « Prénom Nom, Administrateur » → « Administrateur »
 *   « X SA, personne morale liée à Prénom Nom, Administrateur » → « proche : Administrateur »
 */
export function fonctionDeclarant(ligne) {
  const texte = String(ligne ?? "").replace(/\s+/g, " ").trim();
  const lien = texte.search(/li[ée]e?s?\s+(?:à|a|au|aux)\s/i);
  const utile = lien >= 0 ? texte.slice(lien) : texte;
  const virgule = utile.indexOf(",");
  const brute = (virgule >= 0 ? utile.slice(virgule + 1) : "").split(" / ")[0].trim().slice(0, 80);
  // « PRESIDENT DU CONSEIL » : les capitales d'un formulaire ne crient pas à l'écran.
  const fonction = brute === brute.toUpperCase() && brute.length > 5 ? brute[0] + brute.slice(1).toLowerCase() : brute;
  if (lien >= 0) return fonction ? `proche : ${fonction}` : "proche d'un dirigeant";
  return fonction || "dirigeant";
}

/**
 * Sens d'une opération. Seuls un achat et une vente décidés au prix du marché
 * renseignent sur l'avis du dirigeant : une action gratuite, une levée
 * d'options, un échange ou un apport n'en disent rien, et sont comptés à part.
 */
function sensOperation({ nature, prix, options, instrument }) {
  const surAction = /action|share/i.test(instrument) && !/option|bon|warrant|obligation/i.test(instrument);
  if (options || !(prix > 0) || !surAction) return "autre";
  // Certaines sociétés remplissent la case en deux langues : « Cession / Sale ».
  const francais = nature.split("/")[0].trim();
  if (/^(acquisition|achat|souscription)$/i.test(francais)) return "achat";
  if (/^(cession|vente)$/i.test(francais)) return "vente";
  return "autre";
}

/**
 * Opérations d'une notification. Le document est bilingue : seule la partie
 * française est lue, sinon chaque opération compterait deux fois.
 */
export function lireNotification(texte) {
  const brut = String(texte ?? "").normalize("NFC");
  const fin = brut.search(/Individual notification/i);
  const francais = (fin > 0 ? brut.slice(0, fin) : brut).replace(/[ \t\u00a0\u202f]+/g, " ");
  const isin = francais.match(/\b([A-Z]{2}[A-Z0-9]{9}\d)\b/)?.[1] ?? null;
  const personne = francais.match(/ETROITEMENT LIEE\s*:\s*\n+([\s\S]*?)\n\s*NOTIFICATION INITIALE/i)?.[1] ?? "";
  const options = /ATTRIBUTION\s+D[’']ACTIONS GRATUITES OU DE PERFORMANCES?\s*:\s*OUI/i.test(francais);

  const operations = francais.split(/DATE DE LA TRANSACTION\s*:/i).slice(1).map((bloc) => {
    const champ = (nom) => bloc.match(new RegExp(`${nom}\\s*:\\s*([^\\n]*)`, "i"))?.[1]?.trim() ?? "";
    // Le prix et le volume agrégés résument les exécutions détaillées au-dessus.
    const agrege = bloc.split(/INFORMATIONS AGREGEES/i)[1] ?? bloc;
    const prixLu = agrege.match(/PRIX(?: UNITAIRE)?\s*:\s*([\d\s.,]+?)\s*([A-Za-zÀ-ÿ. ]*)\n/i);
    const volume = nombre(agrege.match(/VOLUME\s*:\s*([\d\s.,]+)/i)?.[1]);
    const prix = nombre(prixLu?.[1]);
    const nature = champ("NATURE DE LA TRANSACTION");
    const instrument = champ("DESCRIPTION DE L[’']INSTRUMENT FINANCIER");
    return {
      date: dateFrancaise(bloc.slice(0, 40)),
      nature,
      prix,
      volume,
      devise: /euro/i.test(prixLu?.[2] ?? "") ? "EUR" : prixLu?.[2]?.trim() || null,
      montant: prix != null && volume != null ? Math.round(prix * volume) : null,
      sens: sensOperation({ nature, prix, options, instrument }),
    };
  });
  return { isin, fonction: fonctionDeclarant(personne), operations: operations.filter((o) => o.date) };
}

/** Achats et ventes au prix du marché, les plus récents d'abord : sans ce tri, les actions gratuites remplissaient la liste. */
export const operationsDeMarche = (operations = []) => operations.filter((o) => o.sens !== "autre").slice(0, 8);

/** Cumul des achats et des ventes en euros, et nombre d'opérations sans signification. */
export function resumerOperations(operations = []) {
  const cumul = (sens) => {
    const l = operations.filter((o) => o.sens === sens);
    const enEuros = l.filter((o) => o.devise === "EUR" && o.montant > 0);
    return { nombre: l.length, montant: enEuros.reduce((s, o) => s + o.montant, 0), horsTotal: l.length - enEuros.length };
  };
  return { achats: cumul("achat"), ventes: cumul("vente"), autres: operations.filter((o) => o.sens === "autre").length };
}

/** ISIN et nom déposé d'une société de la place de Paris. `null` si inconnue. */
export async function identiteParis(symbole) {
  const mnemo = mnemonique(symbole);
  if (!mnemo) return null;
  return cached(`amf:identite:${mnemo}`, 30 * JOUR, async () => {
    const where = encodeURIComponent(`identificationsociete_iso_code_tkr_iso_cd_tkr="${mnemo}"`);
    const champs = "identificationsociete_iso_cd_isi,identificationsociete_iso_nom_soc";
    const ordre = encodeURIComponent("informationdeposee_inf_dat_emt desc");
    const corps = await (await lire(`${REGISTRE}?where=${where}&order_by=${ordre}&limit=1&select=${champs}`)).json();
    const l = corps?.results?.[0];
    return l?.identificationsociete_iso_cd_isi
      ? { isin: l.identificationsociete_iso_cd_isi, nom: l.identificationsociete_iso_nom_soc }
      : null;
  });
}

/**
 * Airbus dépose ses documents aux Pays-Bas, donc le registre français ne connaît
 * pas son symbole ; ses vendeurs, eux, se déclarent bien à l'AMF. C'est le seul
 * titre du fichier des positions dans ce cas (vérifié le 2026-12-28).
 */
const SUIVIES_HORS_REGISTRE = { "AIR.PA": { isin: "NL0000235190", nom: "AIRBUS" } };

/** Société dont on peut lire les positions vendeuses : celle du registre, sinon Airbus. */
export const societePourPositions = (symbole, societe) => societe ?? SUIVIES_HORS_REGISTRE[symbole] ?? null;

async function texteNotification(chemin) {
  return cached(`amf:dd:${chemin}`, 30 * JOUR, async () => {
    const tampon = Buffer.from(await (await lire(`${BDIF}/documents/${chemin}`)).arrayBuffer());
    // Une page de maintenance répond aussi 200. Une erreur n'est pas gardée en cache, un texte vide le serait trente jours.
    if (tampon.length > TAILLE_MAX_PDF || tampon.subarray(0, 5).toString("latin1") !== "%PDF-") throw new Error("document non lisible");
    return lireTextePdf(tampon, { pages: 3 });
  });
}

/** Chemin d'un document BDIF : rien d'autre ne doit pouvoir entrer dans l'adresse. */
const CHEMIN_SUR = /^\d{4}\/[A-Za-z0-9]+\/[A-Fa-f0-9]+\.pdf$/;

/**
 * Opérations des dirigeants sur douze mois. La recherche se fait par nom, et
 * chaque notification est ensuite vérifiée par son ISIN : « ALTAREA » remonte
 * aussi les titres de sa holding.
 */
export async function operationsDirigeants({ isin, nom }, { maintenant = Date.now(), lireTexte = texteNotification } = {}) {
  const url = `${BDIF}/informations?from=0&size=40&typesInformation=DD&rechercheTexte=${encodeURIComponent(nom)}`;
  const corps = await (await lire(url, { Accept: "application/json" })).json();
  if (!Array.isArray(corps?.result)) throw new Error("réponse inattendue");
  const depuis = new Date(maintenant - 365 * JOUR).toISOString();
  const recentes = corps.result.filter((r) => r.datePublication >= depuis && CHEMIN_SUR.test(r.documents?.[0]?.path ?? ""));
  const lues = await Promise.all(
    recentes.slice(0, NOTIFICATIONS_LUES).map(async (r) => {
      const chemin = r.documents[0].path;
      const n = await lireTexte(chemin).then(lireNotification).catch(() => null);
      // Sans ISIN, impossible de dire de quelle société parle le document : illisible, et non « rien à signaler ».
      return n?.isin && { ...n, lien: `${BDIF}/documents/${chemin}` };
    })
  );
  const operations = lues
    .filter((n) => n?.isin === isin)
    .flatMap((n) => n.operations.map((o) => ({ ...o, fonction: n.fonction, lien: n.lien })))
    .sort((a, b) => b.date.localeCompare(a.date));
  return {
    ...resumerOperations(operations),
    operations: operationsDeMarche(operations),
    lues: lues.filter(Boolean).length,
    illisibles: lues.filter((n) => !n).length,
    // L'écran dit que le cumul est partiel quand tout n'a pas été lu.
    partiel: recentes.length > NOTIFICATIONS_LUES,
  };
}

/** Lignes du fichier CSV de l'AMF, réduites à ce qui sert. */
export function lirePositions(csv) {
  return String(csv ?? "")
    .split(/\r?\n/)
    .slice(1)
    .map((ligne) => ligne.split(";").map((c) => c.replace(/^"|"$/g, "").trim()))
    .filter((c) => c.length >= 8)
    .map(([detenteur, , , ratio, isin, debut, , fin]) => ({ detenteur, ratio: nombre(ratio), isin, debut, fin: fin || null }));
}

/**
 * Positions en cours sur un titre. Un détenteur a une ligne par palier franchi ;
 * seule la dernière vaut, et une date de fin veut dire repassé sous 0,5 %.
 */
export function positionsOuvertes(lignes, isin, maintenant = Date.now()) {
  const dernieres = new Map();
  for (const l of lignes) {
    if (l.isin !== isin || l.ratio == null) continue;
    const connue = dernieres.get(l.detenteur);
    if (!connue || l.debut > connue.debut) dernieres.set(l.detenteur, l);
  }
  const limite = new Date(maintenant - AGE_MAX_POSITION_JOURS * JOUR).toISOString().slice(0, 10);
  const positions = [...dernieres.values()]
    .filter((l) => !l.fin && l.debut >= limite)
    .sort((a, b) => b.ratio - a.ratio)
    .map(({ detenteur, ratio, debut }) => ({ detenteur, pct: ratio, depuis: debut }));
  return { totalPct: Number(positions.reduce((s, p) => s + p.pct, 0).toFixed(2)), positions };
}

const jourIso = (ms) => new Date(ms).toISOString().slice(0, 10);

/**
 * Le total des positions publiées, à chaque date où il change : les mêmes
 * règles que `positionsOuvertes`, rejouées sur cinq ans. Le dernier palier est
 * donc le total du jour.
 *
 * Forme compacte, un titre pouvant avoir deux mille déclarations : date, total
 * en % du capital, nombre de fonds.
 *   { paliers: [["2026-04-15", 1.9, 2], …] }
 */
export function evolutionPositions(lignes, isin, maintenant = Date.now()) {
  const parFonds = new Map();
  for (const l of lignes) {
    if (l.isin !== isin || l.ratio == null) continue;
    if (!parFonds.has(l.detenteur)) parFonds.set(l.detenteur, []);
    parFonds.get(l.detenteur).push(l);
  }

  const fin = jourIso(maintenant);
  const depart = jourIso(maintenant - HISTORIQUE_JOURS * JOUR);
  const changements = new Map();
  const noter = (date, fonds, pct) => {
    if (date > fin) return;
    if (!changements.has(date)) changements.set(date, []);
    changements.get(date).push([fonds, pct]);
  };
  for (const [fonds, siennes] of parFonds) {
    // Tri stable : à date égale, la première ligne du fichier vaut, comme pour le total du jour.
    const suite = siennes.sort((a, b) => a.debut.localeCompare(b.debut)).filter((l, i, t) => i === 0 || l.debut !== t[i - 1].debut);
    suite.forEach((l, i) => {
      noter(l.debut, fonds, l.ratio);
      const oubli = jourIso(Date.parse(l.debut) + (AGE_MAX_POSITION_JOURS + 1) * JOUR);
      const sortie = l.fin && l.fin < oubli ? l.fin : oubli;
      if (!suite[i + 1] || sortie < suite[i + 1].debut) noter(sortie, fonds, 0);
    });
  }

  const ouvertes = new Map();
  const photo = (date) => [date, Number([...ouvertes.values()].reduce((s, pct) => s + pct, 0).toFixed(2)), ouvertes.size];
  const dates = [...changements.keys()].sort();
  const appliquer = (date) => {
    for (const [nom, pct] of changements.get(date)) {
      if (pct > 0) ouvertes.set(nom, pct);
      else ouvertes.delete(nom);
    }
  };
  dates.filter((d) => d <= depart).forEach(appliquer);
  const paliers = [photo(depart)];
  for (const date of dates.filter((d) => d > depart)) {
    appliquer(date);
    paliers.push(photo(date));
  }
  return { paliers };
}

export async function positionsVendeuses({ isin }, { maintenant = Date.now() } = {}) {
  const lignes = await cached("amf:positions", 12 * 3_600_000, async () => {
    const lues = lirePositions(await (await lire(POSITIONS)).text());
    // Un fichier vidé ou changé de forme ne doit pas se lire « aucun vendeur ».
    if (lues.length < 1000) throw new Error("fichier incomplet");
    return lues;
  });
  const historique = evolutionPositions(lignes, isin, maintenant);
  // Une société étrangère sans aucune déclaration relève presque toujours d'un autre régulateur : « aucun vendeur » serait faux.
  if (!isin.startsWith("FR") && !historique.paliers.some(([, , fonds]) => fonds > 0)) return { etat: "horsPerimetre" };
  return { ...positionsOuvertes(lignes, isin, maintenant), historique };
}
