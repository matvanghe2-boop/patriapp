import { coutPosition, valeurPosition } from "./finance";

/**
 * Résultat net de chaque ligne, en euros : ce qu'elle a déjà rapporté (plus et
 * moins-values réalisées, dividendes) plus ce qu'elle vaut encore en gain ou en
 * perte (latent).
 *
 * Une seule fonction pour les deux écrans qui affichent ce chiffre — le Bilan
 * de Stratégie & Logs et l'onglet Performance — pour qu'ils ne puissent pas se
 * contredire.
 *
 * LES FRAIS NE SONT PAS SOUSTRAITS ICI. Ceux d'achat sont déjà dans le PRU
 * (`computeBuyOperation`), ceux de vente déjà retirés de `plusValueRealisee`
 * (`computeSellOperation`). La première version les retranchait une seconde
 * fois : un achat à 100 € avec 5 € de frais, cours inchangé, affichait −10 €
 * pour 5 € réellement perdus. `feesTotal` reste fourni à titre d'information.
 */

const normaliser = (s) => String(s ?? "").trim().toUpperCase();
const somme = (liste, f) => liste.reduce((s, x) => s + (Number(f(x)) || 0), 0);

export function resultatsParLigne(operations = [], positions = []) {
  const lignes = new Map();
  // Le journal désigne un titre par son ticker ou par son nom : les deux
  // doivent mener à la même ligne, sinon son latent compterait deux fois.
  const cleParNom = new Map();

  const ligneDe = (cle, label) => {
    if (!lignes.has(cle)) lignes.set(cle, { label, nom: null, ops: [], detenues: [] });
    return lignes.get(cle);
  };

  for (const p of positions) {
    const cle = normaliser(p.ticker) || normaliser(p.name);
    if (!cle) continue;
    const ligne = ligneDe(cle, p.ticker || p.name);
    ligne.nom ??= p.name || null;
    ligne.detenues.push(p);
    if (p.name) cleParNom.set(normaliser(p.name), cle);
  }

  for (const op of operations) {
    // Versements, retraits et ajustements de solde ne portent sur aucun titre.
    const actif = normaliser(op?.asset);
    if (!actif) continue;
    const cle = lignes.has(actif) ? actif : cleParNom.get(actif) ?? actif;
    ligneDe(cle, op.asset).ops.push(op);
  }

  const rows = [...lignes].map(([key, { label, nom, ops, detenues }]) => {
    const achats = ops.filter((o) => o.type === "ACHAT");
    const ventes = ops.filter((o) => o.type === "VENTE");
    const dates = ops.map((o) => o.date).filter(Boolean).sort();

    const currentQty = somme(detenues, (p) => p.quantity);
    const cout = somme(detenues, coutPosition);
    const latentPV = somme(detenues, valeurPosition) - cout;

    const gainsRealises = somme(ventes, (o) => Math.max(0, Number(o.plusValueRealisee) || 0));
    const pertesRealisees = somme(ventes, (o) => Math.min(0, Number(o.plusValueRealisee) || 0));
    const realizedPV = gainsRealises + pertesRealisees;
    const dividendsTotal = somme(
      ops.filter((o) => o.type === "DIVIDENDE"),
      (o) => o.amount ?? o.montantNet
    );
    const netResult = realizedPV + latentPV + dividendsTotal;

    /*
     * Capital engagé : prix de revient des titres encore détenus, plus celui
     * des titres vendus (montant encaissé − plus-value). Sommer les seuls
     * ACHATS du journal oubliait les titres saisis à la main : dix titres saisis
     * puis un acheté, et le gain des onze se rapportait au prix d'un seul.
     */
    const totalInvested = cout + somme(ventes, (o) => (Number(o.montantNet) || 0) - (Number(o.plusValueRealisee) || 0));

    return {
      key,
      label,
      nom,
      statut: currentQty > 0 ? "en_position" : ventes.length > 0 ? "cloturee" : "inconnu",
      nbOperations: ops.length,
      totalBuyQty: somme(achats, (o) => o.quantity),
      totalSellQty: somme(ventes, (o) => o.quantity),
      currentQty,
      // Seul chiffre de la ligne qui ne soit pas en euros : le PRU se lit en
      // face du cours, dans la devise de cotation.
      pru: currentQty > 0 ? somme(detenues, (p) => p.quantity * p.pru) / currentQty : null,
      devise: detenues.find((p) => p.currency)?.currency || "EUR",
      totalInvested,
      feesTotal: somme(ops, (o) => o.fees),
      gainsRealises,
      pertesRealisees,
      realizedPV,
      latentPV,
      dividendsTotal,
      netResult,
      rendementPct: totalInvested > 0 ? (netResult / totalInvested) * 100 : null,
      firstDate: dates[0],
      lastDate: dates[dates.length - 1],
    };
  });

  // En position d'abord (par capital engagé décroissant), puis les lignes
  // clôturées (dernière opération la plus récente en tête).
  const ordre = { en_position: 0, cloturee: 1, inconnu: 2 };
  return rows.sort((a, b) => {
    if (a.statut !== b.statut) return ordre[a.statut] - ordre[b.statut];
    if (a.statut === "en_position") return b.totalInvested - a.totalInvested;
    return String(b.lastDate ?? "").localeCompare(String(a.lastDate ?? ""));
  });
}

/** Totaux d'un ensemble de lignes, mêmes notions et mêmes signes. */
export function totalResultats(rows) {
  const investi = somme(rows, (r) => r.totalInvested);
  const net = somme(rows, (r) => r.netResult);
  return {
    investi,
    frais: somme(rows, (r) => r.feesTotal),
    realise: somme(rows, (r) => r.realizedPV),
    latent: somme(rows, (r) => r.latentPV),
    dividendes: somme(rows, (r) => r.dividendsTotal),
    net,
    rendementPct: investi > 0 ? (net / investi) * 100 : null,
  };
}
