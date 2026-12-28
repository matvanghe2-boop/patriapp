/**
 * Catalogue du moteur d'analyse : les familles, et les critères de chacune.
 *
 * C'est la SEULE liste. Le calcul (`mesures.js`), la notation (`notation.js`),
 * l'encodage (`instantane.js`), les écrans et `ANALYSE_SPEC.md` s'y réfèrent ;
 * `catalogue.test.js` refuse un critère absent du document.
 *
 * Trois partis pris :
 *
 * **Un rang, pas un seuil.** « PER sous 15 » n'a pas le même sens pour une
 * banque et pour un éditeur de logiciels. Chaque valeur est donc située parmi
 * les sociétés de son secteur ; seuls la tendance et le risque se comparent à
 * tout l'univers, parce qu'une perte de 60 % fait mal dans tous les secteurs.
 *
 * **Un critère sans objet n'est pas une donnée manquante.** Une banque n'a pas
 * d'EBITDA qui veuille dire quelque chose : le critère est écarté pour elle, au
 * lieu d'abaisser sa couverture.
 *
 * **Pas de note globale.** Une moyenne de toutes les familles masquerait ce
 * qui compte : une société excellente et hors de prix aurait la même note
 * qu'une société médiocre et bradée.
 */

const FINANCE = "Financial Services";
const IMMOBILIER = "Real Estate";

/** Chaque question appelle un « oui » quand la note est haute : sinon 81 en Prix se lit « très chère ». */
export const FAMILLES = [
  { cle: "qualite", libelle: "Qualité", question: "L'entreprise gagne-t-elle bien sa vie ?" },
  { cle: "solidite", libelle: "Solidité", question: "Peut-elle encaisser un coup dur ?" },
  { cle: "croissance", libelle: "Croissance", question: "Grandit-elle, et doit-elle continuer selon les analystes ?" },
  { cle: "prix", libelle: "Prix", question: "Son prix est-il raisonnable face aux autres ?" },
  { cle: "dividende", libelle: "Dividende", question: "Ce qu'elle verse est-il tenable ?" },
  { cle: "tendance", libelle: "Tendance", question: "Le cours monte-t-il depuis un an ?" },
  { cle: "risque", libelle: "Stabilité", question: "Le cours est-il plutôt calme ?" },
];

/**
 * `sens` : « haut » quand une valeur élevée est favorable, « bas » sinon.
 * `groupe` : l'ensemble de comparaison, le secteur par défaut.
 * `sansObjet` : secteurs pour lesquels le critère ne veut rien dire.
 */
export const CRITERES = [
  // ── Qualité ──────────────────────────────────────────────────────────────
  {
    cle: "roicPct", famille: "qualite", libelle: "Rentabilité du capital investi", unite: "%", sens: "haut",
    sansObjet: [FINANCE], source: "comptes",
    calcul: "EBIT après impôt ÷ capital investi, dernier exercice.",
    aide: "Ce que rapporte chaque euro placé dans l'entreprise, dette comprise.",
  },
  {
    cle: "roePct", famille: "qualite", libelle: "Rentabilité des capitaux propres", unite: "%", sens: "haut", source: "comptes",
    calcul: "Résultat net ÷ capitaux propres, dernier exercice. Non évaluable si les capitaux propres sont négatifs.",
    aide: "Ce que gagne l'entreprise avec l'argent de ses actionnaires.",
  },
  {
    cle: "margeOperationnellePct", famille: "qualite", libelle: "Marge opérationnelle", unite: "%", sens: "haut",
    // Foncières : les réévaluations d'immeubles entrent dans l'EBIT, la moitié dépassait 100 %.
    sansObjet: [FINANCE, IMMOBILIER], source: "comptes",
    calcul: "EBIT ÷ chiffre d'affaires, dernier exercice.",
    aide: "Ce qui reste de chaque euro vendu une fois l'activité payée.",
  },
  {
    cle: "rentabiliteBrutePct", famille: "qualite", libelle: "Marge brute sur actifs", unite: "%", sens: "haut",
    sansObjet: [FINANCE], source: "comptes",
    calcul: "Marge brute ÷ total de l'actif, dernier exercice.",
    aide: "Ce que les produits rapportent au regard des moyens engagés. Difficile à embellir.",
  },
  {
    cle: "conversionTresorerie", famille: "qualite", libelle: "Bénéfice transformé en trésorerie", unite: "×", sens: "haut",
    sansObjet: [FINANCE], source: "comptes",
    calcul: "Flux d'exploitation cumulé ÷ résultat net cumulé, sur trois exercices. Non évaluable si le résultat cumulé est négatif.",
    aide: "Sous 1, une partie du bénéfice n'est pas encore entrée en caisse.",
  },
  {
    cle: "instabiliteMargePts", famille: "qualite", libelle: "Variation de la marge nette", unite: "pts", sens: "bas",
    sansObjet: [IMMOBILIER], source: "comptes",
    calcul: "Écart type de la marge nette sur les exercices publiés, trois au moins.",
    aide: "Une marge stable est plus facile à prévoir.",
  },

  // ── Solidité ─────────────────────────────────────────────────────────────
  {
    cle: "piotroski", famille: "solidite", libelle: "Note de Piotroski", unite: "/9", sens: "haut", source: "comptes",
    calcul: "Neuf critères d'un exercice à l'autre, ramenés sur 9. Non évaluable sous sept critères renseignés.",
    aide: "La situation s'améliore-t-elle d'une année à l'autre ?",
  },
  {
    cle: "detteNetteSurEbitda", famille: "solidite", libelle: "Dette nette / EBITDA", unite: "×", sens: "bas",
    sansObjet: [FINANCE], source: "comptes",
    calcul: "(Dette − trésorerie) ÷ EBITDA, dernier exercice. Négatif : plus de trésorerie que de dette. Non évaluable si l'EBITDA est négatif.",
    aide: "Le nombre d'années d'exploitation pour rembourser la dette.",
  },
  {
    cle: "couvertureInterets", famille: "solidite", libelle: "Intérêts couverts", unite: "×", sens: "haut",
    sansObjet: [FINANCE], source: "comptes",
    calcul: "EBIT ÷ charges d'intérêts, dernier exercice, plafonné à 100.",
    aide: "Combien de fois le résultat paie les intérêts de la dette.",
  },
  {
    cle: "altman", famille: "solidite", libelle: "Score de défaillance d'Altman", unite: "", sens: "haut",
    sansObjet: [FINANCE, IMMOBILIER], source: "comptes",
    calcul: "Z'' = 6,56 × fonds de roulement/actif + 3,26 × réserves/actif + 6,72 × EBIT/actif + 1,05 × capitaux propres/dettes. Sous 1,1 : zone de danger ; au-dessus de 2,6 : zone sûre.",
    aide: "Construit sur des faillites passées : bas, le bilan leur ressemble.",
  },
  {
    cle: "beneish", famille: "solidite", libelle: "Indice de comptes embellis", unite: "", sens: "bas",
    sansObjet: [FINANCE], source: "comptes",
    calcul: "M-score de Beneish à huit variables, entre les deux derniers exercices. Au-dessus de −1,78 : profil proche de comptes manipulés.",
    aide: "Un signal statistique, pas une preuve : une forte croissance suffit à le faire monter.",
  },

  // ── Croissance ───────────────────────────────────────────────────────────
  {
    cle: "croissanceCaPct", famille: "croissance", libelle: "Croissance des ventes", unite: "% / an", sens: "haut", source: "comptes",
    calcul: "Croissance annuelle moyenne du chiffre d'affaires entre le premier et le dernier exercice publiés.",
    aide: "Sur trois ans en général : au-delà, la source ne donne rien.",
  },
  {
    cle: "croissanceBpaPct", famille: "croissance", libelle: "Croissance du bénéfice par action", unite: "% / an", sens: "haut", source: "comptes",
    calcul: "Croissance annuelle moyenne du bénéfice par action dilué. Non évaluable si l'un des deux est négatif.",
    aide: "Tient compte des actions créées ou rachetées.",
  },
  {
    cle: "croissanceAttenduePct", famille: "croissance", libelle: "Croissance attendue du bénéfice", unite: "%", sens: "haut", source: "analystes",
    calcul: "Bénéfice par action estimé pour l'exercice suivant, rapporté à celui de l'exercice en cours. Deux analystes au moins.",
    aide: "Une prévision d'analystes, souvent optimiste.",
  },
  {
    cle: "revisionBpaPct", famille: "croissance", libelle: "Révision des prévisions en 90 jours", unite: "%", sens: "haut", source: "analystes",
    calcul: "Bénéfice par action estimé aujourd'hui, rapporté à l'estimation d'il y a 90 jours, exercice en cours. Deux analystes au moins.",
    aide: "Les analystes relèvent-ils ou abaissent-ils leurs chiffres ?",
  },

  // ── Prix ─────────────────────────────────────────────────────────────────
  {
    cle: "rendementBeneficePct", famille: "prix", libelle: "Bénéfice attendu / cours", unite: "%", sens: "haut", source: "analystes",
    calcul: "100 ÷ PER estimé. L'inverse du PER, qui reste lisible quand le bénéfice est faible.",
    aide: "Le bénéfice prévu pour 100 € d'actions.",
  },
  {
    cle: "rendementFcfPct", famille: "prix", libelle: "Trésorerie libre / capitalisation", unite: "%", sens: "haut",
    sansObjet: [FINANCE], source: "comptes",
    calcul: "Flux de trésorerie libre du dernier exercice, converti dans la devise de cotation, ÷ capitalisation.",
    aide: "L'argent réellement disponible pour 100 € d'actions.",
  },
  {
    cle: "evEbitda", famille: "prix", libelle: "Valeur d'entreprise / EBITDA", unite: "×", sens: "bas",
    sansObjet: [FINANCE], source: "comptes",
    calcul: "(Capitalisation + dette nette) ÷ EBITDA du dernier exercice. Non évaluable si l'EBITDA est négatif.",
    aide: "Le prix de toute l'entreprise, dette comprise.",
  },
  {
    cle: "prixActifNet", famille: "prix", libelle: "Cours / actif net", unite: "×", sens: "bas", source: "comptes",
    calcul: "Capitalisation ÷ capitaux propres du dernier exercice, convertis dans la devise de cotation. Non évaluable s'ils sont négatifs.",
    aide: "Surtout parlant pour une banque ou une foncière.",
  },
  {
    cle: "perVsPassePct", famille: "prix", libelle: "PER face à son passé", unite: "%", sens: "bas", source: "comptes",
    calcul: "Cours ÷ dernier bénéfice par action, rapporté à la moyenne des PER de fin d'exercice, trois au moins.",
    aide: "Plus chère ou moins chère que d'habitude ?",
  },
  {
    cle: "croissanceImplicitePct", famille: "prix", libelle: "Croissance déjà payée", unite: "% / an", sens: "bas",
    sansObjet: [FINANCE], source: "comptes",
    calcul: "Croissance annuelle de la trésorerie libre sur dix ans qui justifie le cours, actualisée à 8,5 % puis 2 % à l'infini. Trésorerie libre moyenne de trois exercices.",
    aide: "Ce que le cours suppose. À comparer à la croissance passée.",
  },

  // ── Dividende ────────────────────────────────────────────────────────────
  {
    cle: "rendementPct", famille: "dividende", libelle: "Rendement du dividende", unite: "%", sens: "haut", source: "cours",
    calcul: "Dividende annuel ÷ cours.",
    aide: "Très élevé, il annonce souvent une baisse du dividende.",
  },
  {
    cle: "payoutPct", famille: "dividende", libelle: "Part du bénéfice versée", unite: "%", sens: "bas", source: "comptes",
    calcul: "Dividendes versés ÷ résultat net, dernier exercice. Non évaluable si le résultat est négatif.",
    aide: "Au-delà de 100 %, l'entreprise verse plus qu'elle ne gagne.",
  },
  {
    cle: "couvertureDividende", famille: "dividende", libelle: "Dividende couvert par la trésorerie", unite: "×", sens: "haut",
    sansObjet: [FINANCE], source: "comptes",
    calcul: "Flux de trésorerie libre ÷ dividendes versés, dernier exercice, plafonné à 20.",
    aide: "Sous 1, le dividende est payé par la dette ou les réserves.",
  },
  {
    cle: "croissanceDividendePct", famille: "dividende", libelle: "Croissance du dividende", unite: "% / an", sens: "haut", source: "comptes",
    calcul: "Croissance annuelle moyenne des dividendes versés, par action, entre le premier et le dernier exercice.",
    aide: "Une hausse régulière dit la confiance de la direction.",
  },
  {
    cle: "variationActionsPct", famille: "dividende", libelle: "Variation du nombre d'actions", unite: "% / an", sens: "bas", source: "comptes",
    calcul: "Variation annuelle moyenne du nombre d'actions en fin d'exercice. Négatif : l'entreprise rachète ses titres.",
    aide: "Des actions nouvelles diluent ta part ; des rachats l'augmentent.",
  },

  // ── Tendance ─────────────────────────────────────────────────────────────
  {
    cle: "momentumPct", famille: "tendance", libelle: "Élan sur douze mois", unite: "%", sens: "haut", groupe: "univers", source: "cours",
    calcul: "Performance dividendes compris entre il y a douze mois et il y a un mois. Le dernier mois est écarté : il corrige souvent l'élan.",
    aide: "Ce qui montait tend à continuer un temps, avec des retournements brutaux.",
  },
  {
    cle: "ecartMoyenne200Pct", famille: "tendance", libelle: "Écart à la moyenne de 200 jours", unite: "%", sens: "haut", groupe: "univers", source: "cours",
    calcul: "Cours ÷ moyenne des 200 dernières clôtures − 1.",
    aide: "Au-dessus de zéro, la tendance de fond est à la hausse.",
  },
  {
    cle: "positionAnnuellePct", famille: "tendance", libelle: "Position dans l'année", unite: "%", sens: "haut", groupe: "univers", source: "cours",
    calcul: "Place du cours entre la plus basse et la plus haute clôture de 52 semaines. 100 % : au plus haut.",
    aide: "Près du plus haut, peu de porteurs perdent de l'argent.",
  },

  // ── Stabilité ────────────────────────────────────────────────────────────
  {
    cle: "volatilitePct", famille: "risque", libelle: "Volatilité sur un an", unite: "%", sens: "bas", groupe: "univers", source: "cours",
    calcul: "Écart type des rendements quotidiens d'un an, ramené à l'année.",
    aide: "L'amplitude habituelle des variations.",
  },
  {
    cle: "perteMaxPct", famille: "risque", libelle: "Pire chute en trois ans", unite: "%", sens: "bas", groupe: "univers", source: "cours",
    calcul: "Plus forte baisse entre un sommet et le creux qui le suit, sur trois ans, dividendes compris.",
    aide: "Ce qu'il aurait fallu supporter au pire moment.",
  },
  {
    cle: "beta", famille: "risque", libelle: "Sensibilité au marché", unite: "×", sens: "bas", groupe: "univers", source: "cours",
    calcul: "Bêta : pente des rendements hebdomadaires du titre sur ceux du STOXX Europe 600, sur deux ans.",
    aide: "À 1,5, le titre bouge en moyenne une fois et demie comme le marché.",
  },
];

export const CLES_CRITERES = CRITERES.map((c) => c.cle);
const PAR_CLE = new Map(CRITERES.map((c) => [c.cle, c]));

export const critereParCle = (cle) => PAR_CLE.get(cle) ?? null;
export const criteresDe = (famille) => CRITERES.filter((c) => c.famille === famille);
export const familleParCle = (cle) => FAMILLES.find((f) => f.cle === cle) ?? null;

/** Le critère a-t-il un sens pour ce secteur ? */
export const estApplicable = (critere, secteur) => !critere.sansObjet?.includes(secteur);

/** Nom lisible de chaque source, affiché à côté du chiffre. */
export const SOURCES = {
  comptes: "Comptes annuels publiés, relevés par Yahoo Finance",
  analystes: "Prévisions d'analystes, relevées par Yahoo Finance",
  cours: "Cours de bourse, Yahoo Finance",
};
