import { garderCopie } from "./sauvegardeAuto";
import { estBacASable, exportAllData } from "./storage";
import { STORAGE_KEYS } from "./PatrimoineContext";

/**
 * Copie interne à appeler juste avant un geste qui réécrit des données en
 * masse : son « Annuler » disparaît en quelques secondes, la copie reste.
 *
 * Les données sont lues tout de suite ; attendre la promesse n'est utile que
 * pour n'écrire qu'une fois la copie posée. Rien en mode essai.
 */
export const copieAvant = async (raison) => (estBacASable() ? false : garderCopie(raison, exportAllData(STORAGE_KEYS)));
