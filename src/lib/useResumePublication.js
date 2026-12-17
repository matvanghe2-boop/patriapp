import { useCallback } from "react";
import { resumerPublication, estCommuniqueDepose } from "./api";
import { usePersistentState } from "./storage";
import { todayIso } from "./finance";
import { tenueDesGuidances } from "../../shared/resumePublication.js";
import {
  enregistrerPublication,
  guidancePrecedente,
  historiqueGuidances,
  clePublication,
} from "./publications";

/**
 * Le serveur ne sait résumer par leur lien que deux sortes de documents : un
 * communiqué déposé (DILA) et un dépôt SEC. Le lien d'agenda d'une société
 * mène à une page web qu'il refuse.
 */
export function lienResumable(lien) {
  return estCommuniqueDepose(lien) || /^https:\/\/(?:www\.)?sec\.gov\//.test(lien || "") ? lien : null;
}

/**
 * Résumés de publications d'une société : la liste gardée, et l'action qui en
 * ajoute un.
 *
 * Partagé par le calendrier (`ResumePublications`) et le fil d'actualité de
 * la fiche Marché : un même communiqué résumé d'un côté apparaît de l'autre,
 * et la guidance précédente se compare de la même façon des deux côtés.
 *
 * `resumer` rend `{ ok: true }`, ou `{ ok: false, motif, lien }` quand le
 * serveur ne peut pas résumer (pas de compte, quota, document illisible). Une
 * panne réseau est levée : à l'appelant de la dire.
 */
export function useResumePublication(ticker, nom) {
  const [publications, setPublications] = usePersistentState("publicationsResumees", []);

  const resumer = useCallback(
    async ({ url = null, texte = "" } = {}) => {
      const precedente = guidancePrecedente(publications, ticker, todayIso());
      const tenue = tenueDesGuidances(historiqueGuidances(publications, ticker));
      const r = await resumerPublication({
        symbole: ticker,
        ...(url ? { url } : { texte }),
        guidancePrecedente: precedente,
        // Le serveur juge la crédibilité de la société sur ce décompte.
        tenue: tenue.total > 0 ? { tenues: tenue.tenues, total: tenue.total } : null,
      });
      if (!r.disponible) return { ok: false, motif: r.motif, lien: r.lien || null };

      setPublications((liste) =>
        enregistrerPublication(liste, {
          ticker,
          nom,
          date: todayIso(),
          cle: clePublication(ticker, r.lien || (texte || "").slice(0, 160)),
          ...r,
        })
      );
      return { ok: true };
    },
    [publications, ticker, nom, setPublications]
  );

  return { publications, setPublications, resumer };
}
