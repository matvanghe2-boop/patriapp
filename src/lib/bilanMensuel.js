import { revisionReferencesEchue } from "../../shared/horizon";
import { eur, nombre, pctPlain } from "./finance";
import { ordre } from "./ordre";

/*
 * Les constats du bilan mensuel, sans son affichage : le rappel en a besoin dès
 * l'ouverture, alors que l'écran (BilanMensuel.jsx) ne s'ouvre qu'à la demande.
 */

/** Le bilan est-il dû ? Jamais vu, ou vu il y a plus de 30 jours. */
export function bilanEstDu(dernierBilan, aujourdhui = new Date()) {
  if (!dernierBilan) return true;
  const vu = new Date(dernierBilan);
  if (Number.isNaN(vu.getTime())) return true;
  return (aujourdhui - vu) / 86400000 >= 30;
}

/**
 * Construit les constats du mois.
 *
 * Chaque constat est chiffré et porte un ton, pour que l'œil aille d'abord à ce
 * qui se dégrade. Aucun conseil : ce sont des faits, la décision reste à
 * l'utilisateur.
 */
export function construireBilan({
  patrimoineNet = 0,
  historyPast = [],
  tauxEpargnePct = 0,
  epargneSecuriteMois = null,
  aujourdhui = new Date(),
}) {
  const constats = [];

  // ─── Variation sur 30 jours ────────────────────────────────────────────────
  const seuil = new Date(aujourdhui.getTime() - 30 * 86400000);
  const anciens = (historyPast || [])
    .filter((h) => h?.date && new Date(h.date) <= seuil)
    .sort((a, b) => ordre(String(a.date), String(b.date)));
  const reference = anciens[anciens.length - 1];

  if (reference && reference.value > 0) {
    const ecart = patrimoineNet - reference.value;
    const ecartPct = (ecart / reference.value) * 100;
    constats.push({
      cle: "variation",
      ton: ecart >= 0 ? "positif" : "negatif",
      texte: `Ton patrimoine net a ${ecart >= 0 ? "progressé" : "reculé"} de ${eur(Math.abs(ecart))} sur 30 jours (${pctPlain(Math.abs(ecartPct))}).`,
    });
  } else {
    constats.push({
      cle: "variation",
      ton: "neutre",
      texte: "Pas encore 30 jours de relevés : la variation mensuelle apparaîtra le mois prochain.",
    });
  }

  // ─── Effort d'épargne ──────────────────────────────────────────────────────
  if (tauxEpargnePct > 0) {
    constats.push({
      cle: "epargne",
      ton: tauxEpargnePct >= 20 ? "positif" : "neutre",
      texte: `Ton taux d'épargne est de ${pctPlain(tauxEpargnePct)} de tes revenus.`,
    });
  }

  // ─── Matelas de sécurité ───────────────────────────────────────────────────
  if (epargneSecuriteMois != null) {
    const suffisant = epargneSecuriteMois >= 3;
    constats.push({
      cle: "matelas",
      ton: suffisant ? "positif" : "negatif",
      texte: suffisant
        ? `Ton épargne de sécurité couvre ${nombre(epargneSecuriteMois, 1)} mois de dépenses.`
        : `Ton épargne de sécurité ne couvre que ${nombre(epargneSecuriteMois, 1)} mois de dépenses — en dessous des trois mois habituellement retenus.`,
    });
  }

  return {
    constats,
    revision: revisionReferencesEchue(aujourdhui),
    // Le relevé d'il y a trente jours, d'où le récit fait rouler le montant.
    reference: reference && reference.value > 0 ? reference.value : null,
  };
}
