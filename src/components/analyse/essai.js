import { FAMILLES, familleParCle } from "../../../shared/analyse/catalogue.js";

/** Ce que l'essai sur le passé dit d'une famille, en une phrase. */
export function phraseEssai(essai, cle) {
  const r = essai?.familles?.[cle];
  if (!r || r.verdict === "nonTeste") return "Cette note n'a pas pu être éprouvée sur le passé.";
  if (r.verdict === "demontre") return "Sur le passé, les sociétés les mieux notées ici ont ensuite fait un peu mieux que les autres.";
  if (r.verdict === "inverse") return "Sur le passé, les sociétés les mieux notées ici ont ensuite fait moins bien.";
  return "Sur le passé, cette note n'a rien prédit : elle décrit la société, sans annoncer le cours.";
}

/** Bilan d'ensemble : quelles familles ont départagé les valeurs, et lesquelles non. */
export function bilanEssai(essai) {
  if (!essai) return null;
  const noms = (verdict) => FAMILLES.filter((f) => essai.familles?.[f.cle]?.verdict === verdict).map((f) => familleParCle(f.cle).libelle);
  return { demontrees: noms("demontre"), sansEffet: noms("nonDemontre"), inverses: noms("inverse") };
}
