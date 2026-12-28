/**
 * Chiffre d'affaires des sociétés par zone géographique — pour situer une
 * action là où elle VEND, et non là où elle est cotée.
 *
 * Rangée d'après son suffixe `.PA`, Vusion passait pour 100 % française alors
 * que l'essentiel de ses ventes se fait aux États-Unis ; Air Liquide n'en fait
 * qu'un huitième en France. Le siège dit où une société est domiciliée ; son
 * chiffre d'affaires dit à quelles économies son résultat est exposé.
 *
 * RÈGLES DE CE CATALOGUE
 *  - Uniquement des montants PUBLIÉS, recopiés tels quels en millions d'euros,
 *    avec leur source, la période et la date de publication. La part de
 *    chaque zone se calcule à partir d'eux.
 *  - La publication la PLUS RÉCENTE d'abord (demande de l'utilisateur,
 *    2026-12-28), même si elle détaille moins que le rapport annuel : ses
 *    totaux sont exacts, et le dernier détail publié sert de `cle`.
 *  - Les sociétés publient des ZONES, rarement des pays, et chacune découpe à
 *    sa façon. Une ligne de la source qui tient dans une zone de l'application
 *    porte cette `zone`.
 *  - Une ligne qui en chevauche plusieurs (« EMEA », « Asie et Moyen-Orient »)
 *    porte une `cle` : le poids de chaque zone, tiré d'un autre chiffre publié
 *    quand il existe, sinon à parts égales. `base` dit en une phrase d'où il
 *    vient, et l'écran l'affiche. Ces parts sont marquées `estimee` : elles ne
 *    se présentent jamais comme un chiffre de la société. (Jusqu'au 2026-12-28
 *    ces lignes restaient en blocs, hors des zones et du globe : l'utilisateur
 *    a demandé de tout voir réuni.)
 *  - À remettre à jour après chaque publication trimestrielle : fin février,
 *    fin avril, fin juillet et fin octobre (Vusion détaille la France dans son
 *    rapport semestriel, fin septembre).
 *
 * Une action absente du catalogue garde le pays de sa place de cotation, et
 * l'écran dit quelle part du portefeuille en relève.
 */

/** Zones de l'application, du plus proche au plus lointain. */
export const ZONES = ["France", "Europe hors France", "Amériques", "Asie-Pacifique", "Afrique & Moyen-Orient"];

/**
 * Pays → zone, pour ranger les lignes situées d'après un pays (siège des
 * sociétés d'un indice, pays enregistré, place de cotation). Noms tels que les
 * écrivent compositionEtf.js et eligibilitePea.js.
 */
export const ZONE_DU_PAYS = {
  France: "France",
  Allemagne: "Europe hors France",
  Autriche: "Europe hors France",
  Belgique: "Europe hors France",
  Danemark: "Europe hors France",
  Espagne: "Europe hors France",
  Finlande: "Europe hors France",
  Grèce: "Europe hors France",
  Hongrie: "Europe hors France",
  Irlande: "Europe hors France",
  Italie: "Europe hors France",
  Luxembourg: "Europe hors France",
  Norvège: "Europe hors France",
  "Pays-Bas": "Europe hors France",
  Pologne: "Europe hors France",
  Portugal: "Europe hors France",
  "Royaume-Uni": "Europe hors France",
  Suède: "Europe hors France",
  Suisse: "Europe hors France",
  Tchéquie: "Europe hors France",
  "États-Unis": "Amériques",
  Canada: "Amériques",
  Brésil: "Amériques",
  Mexique: "Amériques",
  Japon: "Asie-Pacifique",
  Chine: "Asie-Pacifique",
  "Hong Kong": "Asie-Pacifique",
  Australie: "Asie-Pacifique",
  "Corée du Sud": "Asie-Pacifique",
  Inde: "Asie-Pacifique",
  Singapour: "Asie-Pacifique",
  Taïwan: "Asie-Pacifique",
  Israël: "Afrique & Moyen-Orient",
  "Afrique du Sud": "Afrique & Moyen-Orient",
};

export const zoneDuPays = (pays) => ZONE_DU_PAYS[pays] || null;

/**
 * Ticker → chiffre d'affaires par zone. Chaque ligne porte le libellé de la
 * source, son montant, et SOIT la zone de l'application où elle se range,
 * SOIT la clé qui la répartit entre plusieurs, avec sa base.
 */
export const REPARTITION_CA = {
  "DG.PA": {
    societe: "VINCI",
    exercice: 2026,
    periode: "9 mois 2026",
    source: "VINCI — Information trimestrielle au 30 septembre 2026, chiffre d'affaires par zone",
    url: "https://echanges.dila.gouv.fr/OPENDATA/AMF/MKW/2026/10/FCMKW139395_20261022.pdf",
    date: "2026-10-22",
    // Total 55 957 M€, hors chiffre d'affaires travaux hors Groupe des
    // filiales concessionnaires (note de la source).
    lignes: [
      { libelle: "France", montant: 22505, zone: "France" },
      { libelle: "Europe hors France", montant: 21840, zone: "Europe hors France" },
      // Détail au 30 juin 2026 : Amérique du Nord 2 211, Amérique centrale et
      // du Sud 2 090, Afrique 775, Asie-Pacifique et Moyen-Orient 2 013. Ce
      // dernier se partage comme les 3 805 de 2025 : Océanie 2 085, puis
      // moitié-moitié pour « Asie et Moyen-Orient » (1 720). D'où 1 558 et 455.
      {
        libelle: "International hors Europe",
        montant: 11612,
        cle: { Amériques: 4301, "Asie-Pacifique": 1558, "Afrique & Moyen-Orient": 775 + 455 },
        base: "au premier semestre 2026, les Amériques en faisaient 61 % et l'Afrique 11 % ; le reste, « Asie-Pacifique et Moyen-Orient », suit le détail de 2025 (Océanie 55 %, puis moitié-moitié faute de chiffre)",
        urlBase: "https://www.vinci.com/publi/vinci/vinci-rapport-financier-semestriel-2026.pdf",
      },
    ],
  },
  "SU.PA": {
    societe: "Schneider Electric",
    exercice: 2026,
    periode: "9 mois 2026",
    source: "Schneider Electric — Chiffre d'affaires du troisième trimestre 2026, neuf premiers mois par région",
    url: "https://echanges.dila.gouv.fr/OPENDATA/AMF/ECO/2026/10/FCECO083463_20261016.pdf",
    date: "2026-10-16",
    // Quatre régions depuis le 1er janvier 2026. Le premier semestre 2025
    // existe dans l'ancien découpage (Europe de l'Ouest 4 426, Asie-Pacifique
    // 5 287, Reste du monde 2 282) et dans le nouveau (Europe 4 910, Chine &
    // Asie de l'Est 3 356, Asie du Sud & International 3 729) : c'est ce qui
    // permet de lire l'un dans l'autre.
    lignes: [
      { libelle: "Amérique du Nord", montant: 12949, zone: "Amériques" },
      // France 2 240 sur 9 316 en Europe de l'Ouest en 2025 ; l'Europe entière
      // en fait 4 910 / 4 426 fois plus, soit 10 335.
      {
        libelle: "Europe",
        montant: 7951,
        cle: { France: 2240, "Europe hors France": 8095 },
        base: "la France faisait 24 % de l'Europe de l'Ouest en 2025 (2 240 M€), soit 22 % de l'Europe entière du nouveau découpage",
        urlBase: "https://echanges.dila.gouv.fr/OPENDATA/AMF/ECO/2026/03/FCECO081373_20260327.pdf",
      },
      { libelle: "Chine & Asie de l'Est", montant: 5949, zone: "Asie-Pacifique" },
      // Asie du Sud et Océanie : 5 287 − 3 356 = 1 931. Moyen-Orient, Afrique et
      // Amérique du Sud : 2 282 − (4 910 − 4 426) = 1 798, moitié-moitié.
      {
        libelle: "Asie du Sud & International",
        montant: 5837,
        cle: { "Asie-Pacifique": 1931, "Afrique & Moyen-Orient": 899, Amériques: 899 },
        base: "l'Asie du Sud et l'Océanie en faisaient 52 % au premier semestre 2025, d'après les deux découpages publiés ; le reste est partagé à parts égales entre Moyen-Orient et Afrique d'un côté, Amérique du Sud de l'autre",
        urlBase: "https://echanges.dila.gouv.fr/OPENDATA/AMF/ECO/2026/07/FCECO082816_20260730.pdf",
      },
    ],
  },
  "AI.PA": {
    societe: "Air Liquide",
    exercice: 2026,
    periode: "9 mois 2026",
    // Gaz & Services, 97 % du chiffre d'affaires (20 482 M€ sur 21 086) : la
    // société ne situe pas le reste, Ingénierie & Technologies.
    source: "Air Liquide — Rapport d'activité du 3e trimestre 2026, chiffre d'affaires Gaz & Services des neuf premiers mois par géographie",
    url: "https://echanges.dila.gouv.fr/OPENDATA/AMF/ECO/2026/10/FCECO083590_20261029.pdf",
    date: "2026-10-29",
    lignes: [
      { libelle: "Amériques", montant: 7965, zone: "Amériques" },
      // 2025 : France 3 264,7 et reste du bloc 7 890,7 (note 2.5 du document
      // annuel). Ce reste se partage comme en 2024, dernier exercice détaillé :
      // 1 100 sur 7 745,2 pour « Moyen-Orient et Afrique », Inde comprise.
      {
        libelle: "Europe, Moyen-Orient et Afrique",
        montant: 8233,
        cle: { France: 3264.7, "Europe hors France": 6770, "Afrique & Moyen-Orient": 1120.7 },
        base: "la France en faisait 29 % en 2025 ; en 2024, le Moyen-Orient et l'Afrique pesaient 1 100 M€ (Inde comprise) sur les 7 745 M€ du reste",
        urlBase: "https://www.airliquide.com/sites/airliquide.com/files/2026-03/air-liquide-2025-universal-registration-document-interactive.pdf",
      },
      { libelle: "Asie-Pacifique", montant: 4284, zone: "Asie-Pacifique" },
    ],
  },
  "VU.PA": {
    societe: "VusionGroup",
    exercice: 2026,
    periode: "9 mois 2026",
    // Données IFRS, comme dans les comptes.
    source: "VusionGroup — Chiffre d'affaires du 3e trimestre 2026, neuf premiers mois par région (IFRS)",
    url: "https://echanges.dila.gouv.fr/OPENDATA/AMF/ACT/2026/10/FCACT081907_20261020.pdf",
    date: "2026-10-20",
    lignes: [
      // « France » : ventes aux distributeurs français, pour leurs magasins en
      // France et à l'étranger (note 15 du rapport semestriel).
      {
        libelle: "Europe, Moyen-Orient et Afrique",
        montant: 330.2,
        cle: { France: 37, "Europe hors France": 172.4 },
        base: "la France en faisait 37 M€ sur 209 au premier semestre 2026 ; le reste est compté tout entier en Europe, la société ne donnant aucun chiffre pour le Moyen-Orient et l'Afrique",
        urlBase: "https://echanges.dila.gouv.fr/OPENDATA/AMF/ACT/2026/09/FCACT081470_20260923.pdf",
      },
      // La société réunit toujours les deux : rapports, planches de l'assemblée
      // et foire aux questions relus le 2026-12-28.
      {
        libelle: "Amériques et Asie-Pacifique",
        montant: 922.2,
        cle: { Amériques: 97, "Asie-Pacifique": 3 },
        base: "la société ne les sépare pas ; d'après la presse (BFM Bourse, janvier 2026), les États-Unis font environ 70 % de l'activité, soit 97 % de ce bloc",
      },
    ],
  },
};

/** Répartition publiée du chiffre d'affaires d'une société ; `null` sinon. */
export function repartitionCaDe(ticker) {
  return REPARTITION_CA[String(ticker || "").toUpperCase()] || null;
}

/** Répartit `quantite` entre les zones d'une clé, dont les poids n'ont pas à faire 1. */
export function repartirSelon(cle, quantite) {
  const somme = Object.values(cle).reduce((s, p) => s + p, 0);
  return Object.entries(cle).map(([zone, poids]) => [zone, (quantite * poids) / somme]);
}

/**
 * Parts du chiffre d'affaires par zone (somme = 1). `estimee` quand la part
 * vient d'une clé de répartition, et non d'un montant publié pour cette zone.
 * @returns {Array<{zone: string, part: number, estimee?: true}>}
 */
export function partsDuChiffreAffaires(repartition) {
  const lignes = repartition?.lignes || [];
  const total = lignes.reduce((s, l) => s + l.montant, 0);
  if (!(total > 0)) return [];
  return lignes.flatMap(({ montant, zone, cle }) =>
    zone ? [{ zone, part: montant / total }] : repartirSelon(cle, montant).map(([z, m]) => ({ zone: z, part: m / total, estimee: true }))
  );
}
