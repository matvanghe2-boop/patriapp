import { differe } from "../differe";
import { GrapheIndisponible } from "../Indisponible";
import { garder } from "../../lib/chargeurs";

/**
 * Les graphiques recharts du Dashboard, chargés après le premier écran.
 *
 * Aucun n'est au-dessus du pli, et la bibliothèque pèse à elle seule plus que
 * tout le reste de l'ouverture. Chacun se pose dans un cadre dont la hauteur
 * est déjà fixée : rien ne bouge à son arrivée.
 */
export const GraphePatrimoine = differe(garder(() => import("./GraphePatrimoine")), GrapheIndisponible);
export const GrapheCascade = differe(garder(() => import("./GrapheCascade")), GrapheIndisponible);
export const GrapheRevenus = differe(garder(() => import("./GrapheRevenus")), GrapheIndisponible);
export const GrapheTrajectoire = differe(garder(() => import("./GrapheTrajectoire")), GrapheIndisponible);
export const GrapheVad = differe(garder(() => import("./GrapheVad")), GrapheIndisponible);
