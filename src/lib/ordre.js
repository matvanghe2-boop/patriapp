/**
 * Ordre de deux dates ISO (« 2026-12-23 », « 2026-12 ») ou de deux identifiants.
 *
 * Même résultat que `localeCompare` sur ces textes sans accent ni majuscule,
 * mais sans charger les règles de tri du français : leur premier usage coûtait
 * plus de 100 ms sur un téléphone, avant le premier affichage. Pour des mots,
 * garder `localeCompare`.
 */
export const ordre = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
