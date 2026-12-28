// Texte d'un PDF.
//
// pdf-parse reçoit une COPIE simple des octets, jamais un `Buffer` : Node range
// les petits fichiers dans une réserve partagée, et le lecteur oublie à quel
// endroit ils y commencent. Il lit alors à côté (« bad XRef entry »), au hasard :
// 16 lectures sur 96 ici, 10 sur 12 en ligne, aucune avec la copie (2026-12-28).
//
// La file ne corrige rien de plus : elle évite seulement de lancer seize
// lectures d'un coup sur une petite instance.

let file = Promise.resolve();

/** Le module interne : le point d'entrée du paquet peut lancer sa démonstration. */
const analyserPdf = async (tampon, options) => (await import("pdf-parse/lib/pdf-parse.js")).default(new Uint8Array(tampon), options);

/** `analyser` est injectable pour les tests. */
export function lireTextePdf(tampon, { pages = 0, analyser = analyserPdf } = {}) {
  const lecture = file.then(async () => (await analyser(tampon, { max: pages })).text ?? "");
  file = lecture.catch(() => {});
  return lecture;
}
