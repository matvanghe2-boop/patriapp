// Texte d'un PDF, un document à la fois.
//
// pdf-parse garde un état commun entre deux lectures : lancées ensemble, elles
// se mélangent et échouent (« bad XRef entry », 5 documents sur 16 à chaque
// essai du 2026-12-28), alors que les mêmes passent toutes à la suite. La file
// vaut pour toute l'instance : deux requêtes peuvent s'y croiser.

let file = Promise.resolve();

/** Le module interne : le point d'entrée du paquet peut lancer sa démonstration. */
const analyserPdf = async (tampon, options) => (await import("pdf-parse/lib/pdf-parse.js")).default(tampon, options);

/** `analyser` est injectable pour les tests. */
export function lireTextePdf(tampon, { pages = 0, analyser = analyserPdf } = {}) {
  const lecture = file.then(async () => (await analyser(tampon, { max: pages })).text ?? "");
  file = lecture.catch(() => {});
  return lecture;
}
