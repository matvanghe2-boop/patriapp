/**
 * Les trois taux d'une projection : prudent, moyen, et celui que l'on mesure
 * chez toi.
 *
 * Le taux mesuré prolonge sur dix ou vingt ans ce qui n'a parfois duré qu'une
 * bonne année. Il reste au choix, mais une projection s'ouvre sur « Prudent ».
 * Ce sont des hypothèses rondes, annoncées comme telles, pas des prévisions.
 */
export const REPERES_TAUX = {
  // Rendement par an d'un placement en actions, frais et dividendes compris.
  // 5 % était déjà l'hypothèse retenue sans rendement mesurable.
  placement: { prudent: 3, moyen: 5 },
  // Hausse par an des dividendes : à peu près les prix, puis un peu plus.
  dividendes: { prudent: 2, moyen: 4 },
};

export const TAUX_PAR_DEFAUT = "prudent";

/** Les taux proposés. « Le tien » n'y figure que s'il a pu être mesuré. */
export function tauxAuChoix({ prudent, moyen }, mesure = null) {
  return [
    { id: "prudent", libelle: "Prudent", taux: prudent },
    { id: "moyen", libelle: "Moyen", taux: moyen },
    ...(Number.isFinite(mesure) ? [{ id: "mesure", libelle: "Le tien", taux: mesure }] : []),
  ];
}
