/**
 * Clés dont deux versions se FUSIONNENT au lieu que la plus récente remplace
 * l'autre (voir storage.js).
 *
 * Presque toutes les données se corrigent : fusionner deux portefeuilles
 * ressusciterait une ligne vendue. Le fil d'actualité, lui, n'est qu'une
 * archive : chaque appareil y ajoute ce qu'il a vu, rien n'en sort. Le dernier
 * qui écrivait effaçait donc des annonces que les sources ne remontent plus.
 *
 * Ce fichier est chargé au démarrage avec le stockage : il n'importe rien.
 */

export const enCapitales = (ticker) => String(ticker || "").trim().toUpperCase();

/**
 * Clé d'une annonce : même titre, même type, même jour. C'est l'identité que
 * le serveur utilise déjà pour fusionner ses sources (`fusion.js`).
 */
export function cleEvenement(e) {
  return `${enCapitales(e?.ticker)}|${e?.type || ""}|${e?.date || ""}`;
}

/** Du plus récent au plus ancien ; l'ordre d'arrivée départage un même jour. */
export const plusRecentDabord = (a, b) => (a.date === b.date ? 0 : a.date > b.date ? -1 : 1);

const estObjet = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

/** Champs qu'une version plus ancienne peut encore apporter : un lien connu ne se perd pas. */
const CHAMPS_A_COMPLETER = ["lien", "name", "fournisseur"];

/**
 * Réunit deux archives, annonce par annonce. `recente` l'emporte sur les
 * champs qu'elle porte ; `ancienne` ajoute ses annonces et comble les vides.
 *
 * Rend `recente` elle-même quand `ancienne` n'apporte rien : c'est à cela que
 * l'appelant reconnaît qu'il n'y a rien à renvoyer.
 */
export function fusionnerFils(ancienne, recente) {
  if (!estObjet(ancienne)) return recente;
  if (!estObjet(recente)) return ancienne;
  let resultat = recente;

  for (const [ticker, anciennes] of Object.entries(ancienne)) {
    if (!Array.isArray(anciennes)) continue;
    const recentes = Array.isArray(recente[ticker]) ? recente[ticker] : [];
    const rangs = new Map(recentes.map((e, i) => [cleEvenement(e), i]));
    let liste = recentes;

    for (const e of anciennes) {
      if (!estObjet(e)) continue;
      const cle = cleEvenement(e);
      const rang = rangs.get(cle);
      if (rang === undefined) {
        rangs.set(cle, liste.length);
        liste = [...liste, e];
        continue;
      }
      const manquants = CHAMPS_A_COMPLETER.filter((c) => !liste[rang][c] && e[c]);
      if (manquants.length === 0) continue;
      const complete = { ...liste[rang], ...Object.fromEntries(manquants.map((c) => [c, e[c]])) };
      liste = liste.map((x, i) => (i === rang ? complete : x));
    }
    if (liste !== recentes) resultat = { ...resultat, [ticker]: [...liste].sort(plusRecentDabord) };
  }
  return resultat;
}

/** Règle de fusion par clé : `(ancienne, recente) => reunie`. Une clé absente garde la règle « la plus récente gagne ». */
export const FUSIONS = { filActualite: fusionnerFils };
