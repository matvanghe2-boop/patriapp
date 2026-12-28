import { useEffect, useMemo, useState } from "react";
import { quandLibre } from "./tempsMort";

/**
 * Prévient quand le diagnostic d'une ligne a changé depuis le relevé précédent.
 *
 * Le relevé se charge dans un temps mort, et son code aussi : l'accueil n'a pas
 * à attendre une analyse que personne n'a demandée. Un seul rappel à la fois,
 * acquitté comme une date de l'agenda.
 *
 * L'identifiant porte les constats annoncés, et non la date du relevé : la
 * comparaison garde la même base pendant cinq semaines, et le même constat,
 * déjà coché, revenait chaque dimanche.
 */
export function construireRappel(lignes, vus = []) {
  const compareAu = lignes.find((l) => l.dossier.compareAu)?.dossier.compareAu;
  if (!compareAu) return null;
  const base = `analyse-${compareAu.slice(0, 10)}|`;
  const connus = new Set(vus.filter((v) => String(v).startsWith(base)).flatMap((v) => v.slice(base.length).split(",")));
  const inedits = lignes
    .map(({ symbole, nom, dossier: { alertes, changements } }) => {
      const neufs = (cles) => cles.map((c) => `${symbole}:${c}`).filter((c) => !connus.has(c));
      return { nom, vigilances: neufs(alertes.filter((a) => a.nouvelle).map((a) => a.cle)), notes: neufs(changements.map((c) => c.famille + (c.ecart > 0 ? "+" : "-"))) };
    })
    .filter((l) => l.vigilances.length + l.notes.length > 0);
  if (inedits.length === 0) return null;
  const nouvelles = inedits.filter((l) => l.vigilances.length > 0);
  const noms = (l) => l.slice(0, 3).map((x) => x.nom).join(", ") + (l.length > 3 ? ` et ${l.length - 3} de plus` : "");
  const id = base + inedits.flatMap((l) => [...l.vigilances, ...l.notes]).sort().join(",");
  return {
    id,
    agendaId: id,
    type: "analyse",
    label: nouvelles.length > 0 ? `Nouvelle vigilance : ${noms(nouvelles)}` : `Analyse modifiée : ${noms(inedits)}`,
  };
}

export function useRappelAnalyse(positions, vus) {
  const [lignes, setLignes] = useState(null);
  useEffect(() => {
    // En économie de données, le relevé attend qu'on ouvre l'onglet Analyse.
    if (!positions?.length || navigator.connection?.saveData) return undefined;
    let annule = false;
    const retirer = quandLibre(async () => {
      try {
        const { chargerAnalyse, rangerLignes } = await import("./analyse");
        const analyse = await chargerAnalyse();
        if (!annule) setLignes(analyse.precedent ? rangerLignes(positions, analyse).societes : null);
      } catch {
        /* pas de relevé : rien à annoncer, l'écran Analyse le dit */
      }
    });
    return () => {
      annule = true;
      retirer();
    };
  }, [positions]);
  return useMemo(() => {
    const rappel = lignes && construireRappel(lignes, Array.isArray(vus) ? vus : []);
    return rappel ? [rappel] : [];
  }, [lignes, vus]);
}
