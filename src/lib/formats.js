/**
 * Formateurs français réutilisés d'un appel à l'autre.
 *
 * `(12).toLocaleString("fr-FR", { … })` fabrique un formateur COMPLET à chaque
 * appel, et c'est le formateur qui coûte cher, pas la mise en forme. Le
 * calendrier annuel en demandait mille par rendu et l'index de recherche mille
 * cinq cents : à eux deux, plusieurs secondes de l'ouverture sur un téléphone.
 *
 * Même résultat, au caractère près : c'est la définition de `toLocaleString`.
 */
const nombres = new Map();
const dates = new Map();

function garde(table, options, creer) {
  const cle = JSON.stringify(options);
  let format = table.get(cle);
  if (!format) table.set(cle, (format = creer(options)));
  return format;
}

/** Équivaut à `n.toLocaleString("fr-FR", options)`. */
export const nombreFr = (n, options = {}) =>
  garde(nombres, options, (o) => new Intl.NumberFormat("fr-FR", o)).format(n);

/** Le même montant, en morceaux (`formatToParts`). */
export const partiesNombreFr = (n, options = {}) =>
  garde(nombres, options, (o) => new Intl.NumberFormat("fr-FR", o)).formatToParts(n);

/** Équivaut à `date.toLocaleDateString("fr-FR", options)`, pour des options qui nomment au moins un champ de date. */
export const dateFr = (date, options) =>
  Number.isNaN(date.getTime())
    ? "Invalid Date"
    : garde(dates, options, (o) => new Intl.DateTimeFormat("fr-FR", o)).format(date);
