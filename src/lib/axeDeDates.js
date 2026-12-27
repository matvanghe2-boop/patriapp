/**
 * Dates proposées à recharts sous un long graphique.
 *
 * Pour choisir les cinq ou six étiquettes qui tiennent, recharts mesure à
 * l'écran le texte de CHAQUE point : deux ans de relevés, c'était sept cents
 * mesures et plus d'une seconde d'écran figé sur un téléphone. On ne lui en
 * propose que quelques-unes, bien réparties, première et dernière comprises :
 * il garde celles qui tiennent.
 *
 * @template T
 * @param {T[]} valeurs  Les abscisses, dans l'ordre du graphique.
 * @param {number} max
 * @returns {T[]}
 */
export function datesProposees(valeurs, max = 40) {
  if (valeurs.length <= max) return valeurs;
  return Array.from({ length: max }, (_, i) => valeurs[Math.round((i * (valeurs.length - 1)) / (max - 1))]);
}

/**
 * Pour `<CartesianGrid vertical={false} verticalCoordinatesGenerator={sansColonnes} />`.
 * Même sans lignes verticales, recharts calcule où elles iraient, et mesure
 * alors un texte par point avant même de connaître les dates.
 */
const AUCUNE = [];
export const sansColonnes = () => AUCUNE;
