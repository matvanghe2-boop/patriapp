/**
 * Essai d'une note sur le passé : statistiques pures.
 *
 * La question posée à chaque note est simple : les sociétés les mieux notées
 * ont-elles ensuite fait mieux que les autres ? On la pose à chaque trimestre
 * séparément, avec ce que l'on savait à cette date, puis on regarde si la
 * réponse tient dans la durée ou si elle doit tout à quelques trimestres.
 */

const moyenne = (l) => l.reduce((s, v) => s + v, 0) / l.length;

/** Rangs de 1 à n, moyens pour les ex æquo. */
function rangs(valeurs) {
  const ordre = valeurs.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]);
  const sortie = new Array(valeurs.length);
  for (let i = 0; i < ordre.length; ) {
    let j = i;
    while (j + 1 < ordre.length && ordre[j + 1][0] === ordre[i][0]) j++;
    for (let k = i; k <= j; k++) sortie[ordre[k][1]] = (i + j) / 2 + 1;
    i = j + 1;
  }
  return sortie;
}

/** Corrélation de Spearman entre la note et le rendement qui a suivi (−1 à 1). */
export function correlationDeRang(x, y) {
  if (x.length < 3 || x.length !== y.length) return null;
  const [a, b] = [rangs(x), rangs(y)];
  const [ma, mb] = [moyenne(a), moyenne(b)];
  let [cov, va, vb] = [0, 0, 0];
  for (let i = 0; i < a.length; i++) {
    cov += (a[i] - ma) * (b[i] - mb);
    va += (a[i] - ma) ** 2;
    vb += (b[i] - mb) ** 2;
  }
  return va && vb ? cov / Math.sqrt(va * vb) : null;
}

/** Rendement moyen du cinquième le mieux noté moins celui du cinquième le moins bien noté. */
export function ecartQuintiles(notes, rendements) {
  const n = Math.floor(notes.length / 5);
  if (n < 5) return null;
  const tries = notes.map((note, i) => [note, rendements[i]]).sort((a, b) => a[0] - b[0]);
  const moy = (l) => moyenne(l.map((p) => p[1]));
  return moy(tries.slice(-n)) - moy(tries.slice(0, n));
}

/** Moyenne d'une suite de trimestres, et ce qu'elle vaut face au hasard. */
export function bilanTrimestres(valeurs) {
  const l = valeurs.filter(Number.isFinite);
  if (l.length < 8) return null;
  const m = moyenne(l);
  const ecart = Math.sqrt(l.reduce((s, v) => s + (v - m) ** 2, 0) / (l.length - 1));
  return { moyenne: m, t: ecart ? m / (ecart / Math.sqrt(l.length)) : 0, partPositive: l.filter((v) => v > 0).length / l.length, trimestres: l.length };
}

/** Au-dessous de 2, un tel résultat arrive trop souvent par hasard pour compter. */
export const SEUIL_T = 2;

/**
 * « demontre », « inverse » (les mieux notées ont fait moins bien) ou
 * « nonDemontre ». L'écart entre les deux cinquièmes extrêmes doit confirmer le
 * lien : une note qui classe un peu mieux le milieu, mais dont les premières
 * font moins bien que les dernières, n'a rien démontré d'utile.
 */
export function verdict(bilan, ecart = null) {
  if (!bilan) return "nonTeste";
  if (ecart != null && Math.sign(ecart) !== Math.sign(bilan.t)) return "nonDemontre";
  if (bilan.t >= SEUIL_T) return "demontre";
  return bilan.t <= -SEUIL_T ? "inverse" : "nonDemontre";
}
