/** Mise en forme d'une mesure, commune aux écrans, au texte envoyé au modèle et aux constats. */

const formats = new Map();
function fr(n, decimales) {
  if (!formats.has(decimales)) {
    formats.set(decimales, new Intl.NumberFormat("fr-FR", { minimumFractionDigits: decimales, maximumFractionDigits: decimales }));
  }
  // Le vrai signe moins, comme dans le reste de l'application.
  return formats.get(decimales).format(n).replace("-", "−");
}

/** « 12,4 % », « 3,1× », « 7/9 ». Un tiret quand la mesure n'existe pas. */
export function formaterMesure(critere, valeur) {
  if (!Number.isFinite(valeur)) return "—";
  const taille = Math.abs(valeur);
  const texte = fr(valeur, taille >= 100 || (critere.unite === "/9" && Number.isInteger(valeur)) ? 0 : taille >= 10 || critere.unite === "/9" ? 1 : critere.unite.startsWith("%") ? 1 : 2);
  if (!critere.unite) return texte;
  return /^[×/]/.test(critere.unite) ? `${texte}${critere.unite}` : `${texte} ${critere.unite}`;
}

export const nombreFr = (n, decimales = 0) => (Number.isFinite(n) ? fr(n, decimales) : "—");
