/**
 * À quoi un portefeuille est sensible, mesuré sur ses propres cours.
 *
 * Tout se calcule sur l'appareil : les poids n'en sortent pas, seuls des
 * symboles servent à demander des cours. La méthode est une régression des
 * rendements hebdomadaires du portefeuille, avec ses poids d'AUJOURD'HUI, sur
 * trois facteurs pris ensemble. Les prendre un par un compterait plusieurs fois
 * la même chose : actions et dollar bougent souvent en même temps.
 */

import { preparerSerie, rendementsHebdo } from "./mesures.js";

/** `choc` : variation illustrée à l'écran. Les symboles sont ceux de Yahoo. */
export const FACTEURS = [
  { cle: "actions", libelle: "Les actions baissent de 10 %", symboles: ["^GSPC", "^STOXX"], choc: -10, aide: "Moyenne du S&P 500 et du STOXX Europe 600, chacun dans sa devise." },
  { cle: "dollar", libelle: "Le dollar baisse de 10 %", symboles: ["EURUSD=X"], inverse: true, choc: -10, aide: "Valeur d'un dollar en euros." },
  { cle: "taux", libelle: "Les taux montent d'environ 0,7 point", symboles: ["IEGA.AS"], choc: -5, aide: "Traduit par une baisse de 5 % d'un fonds d'obligations d'État de la zone euro." },
];

export const SEMAINES_MIN = 60;
const SEMAINES_MAX = 156;
/** Part du portefeuille qui doit avoir un cours une semaine donnée pour qu'elle compte. */
const PART_MIN = 0.8;

/** Moindres carrés avec constante. `null` si les facteurs sont confondus. */
export function regression(y, X) {
  const n = y.length;
  const k = X[0]?.length ?? 0;
  if (!k || n <= k + 2) return null;
  const lignes = X.map((l) => [1, ...l]);
  const p = k + 1;
  // [X'X | I], inversée par Gauss-Jordan : l'inverse sert aussi aux écarts-types.
  const a = Array.from({ length: p }, (_, i) => [
    ...Array.from({ length: p }, (_, j) => lignes.reduce((s, l) => s + l[i] * l[j], 0)),
    ...Array.from({ length: p }, (_, j) => (i === j ? 1 : 0)),
  ]);
  for (let c = 0; c < p; c++) {
    let pivot = c;
    for (let r = c + 1; r < p; r++) if (Math.abs(a[r][c]) > Math.abs(a[pivot][c])) pivot = r;
    if (Math.abs(a[pivot][c]) < 1e-10) return null;
    [a[c], a[pivot]] = [a[pivot], a[c]];
    const d = a[c][c];
    for (let j = 0; j < 2 * p; j++) a[c][j] /= d;
    for (let r = 0; r < p; r++) {
      if (r === c) continue;
      const f = a[r][c];
      for (let j = 0; j < 2 * p; j++) a[r][j] -= f * a[c][j];
    }
  }
  const inverse = a.map((l) => l.slice(p));
  const xy = Array.from({ length: p }, (_, i) => lignes.reduce((s, l, t) => s + l[i] * y[t], 0));
  const coef = inverse.map((l) => l.reduce((s, v, j) => s + v * xy[j], 0));
  const residus = y.map((v, t) => v - lignes[t].reduce((s, x, j) => s + x * coef[j], 0));
  const sce = residus.reduce((s, r) => s + r * r, 0);
  const my = y.reduce((s, v) => s + v, 0) / n;
  const sct = y.reduce((s, v) => s + (v - my) ** 2, 0);
  const variance = sce / (n - p);
  return {
    coefficients: coef.slice(1),
    t: coef.slice(1).map((c, i) => c / Math.sqrt(variance * inverse[i + 1][i + 1])),
    r2: sct > 0 ? 1 - sce / sct : 0,
  };
}

/** Devises cotées en centièmes : le cours de change est celui de l'unité entière. */
const CENTIEMES = { GBp: "GBP", GBX: "GBP", ZAc: "ZAR", ILA: "ILS" };

/** Symbole Yahoo du change d'une devise de cotation, `null` pour l'euro. */
export const symboleChange = (devise) => (devise === "EUR" ? null : `EUR${CENTIEMES[devise] ?? devise}=X`);

/**
 * Rendements vus par un détenteur en euros. Sans cette conversion, un
 * portefeuille tout américain paraissait insensible au dollar (+0,7 % au lieu
 * de −9,3 %) : le cours en dollars, lui, ne bouge pas quand le dollar baisse.
 */
function enEuros(rendements, change) {
  return new Map([...rendements].filter(([s]) => change.has(s)).map(([s, r]) => [s, (1 + r) / (1 + change.get(s)) - 1]));
}

/**
 * @param {Array<{ticker, poids: number, serie: Array, devise?: string}>} lignes  `devise` de cotation, euro si absente ;
 *   une devise inconnue (`null`) ou sans cours de change écarte la ligne
 * @param {Record<string, Array>} seriesFacteurs  symbole → cours, changes compris
 * @returns {null | {semaines, r2, facteurs: Array<{cle, sensibilite, effetPct, net: boolean}>}}
 */
export function sensibilites(lignes, seriesFacteurs) {
  const hebdo = (serie) => rendementsHebdo(preparerSerie(serie));
  const titres = lignes.filter((l) => l.poids > 0).map(({ poids, serie, devise = "EUR" }) => {
    const r = hebdo(serie);
    return { poids, r: devise === "EUR" ? r : enEuros(r, hebdo(devise && seriesFacteurs[symboleChange(devise)])) };
  });
  const total = titres.reduce((s, t) => s + t.poids, 0);
  if (!total) return null;

  const facteurs = FACTEURS.map((f) => ({ ...f, r: f.symboles.map((s) => hebdo(seriesFacteurs[s])) }));
  if (facteurs.some((f) => f.r.some((r) => r.size === 0))) return null;
  const lireFacteur = (f, s) => {
    const v = f.r.map((r) => r.get(s));
    if (v.some((x) => x == null)) return null;
    const m = v.reduce((a, b) => a + b, 0) / v.length;
    return f.inverse ? 1 / (1 + m) - 1 : m;
  };

  const y = [];
  const X = [];
  for (const s of [...facteurs[0].r[0].keys()].sort((a, b) => a - b).slice(-SEMAINES_MAX)) {
    const x = facteurs.map((f) => lireFacteur(f, s));
    const presents = titres.filter((t) => t.r.has(s));
    const part = presents.reduce((a, t) => a + t.poids, 0);
    if (x.includes(null) || part / total < PART_MIN) continue;
    y.push(presents.reduce((a, t) => a + (t.poids / part) * t.r.get(s), 0));
    X.push(x);
  }
  if (y.length < SEMAINES_MIN) return null;
  const r = regression(y, X);
  return r && {
    semaines: y.length,
    r2: r.r2,
    facteurs: FACTEURS.map((f, i) => ({ cle: f.cle, libelle: f.libelle, aide: f.aide, sensibilite: r.coefficients[i], effetPct: r.coefficients[i] * f.choc, net: Math.abs(r.t[i]) >= 2 })),
  };
}
