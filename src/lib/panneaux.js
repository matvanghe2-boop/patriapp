/**
 * Demander l'ouverture d'un panneau sans en connaître l'état : l'appli et la
 * notion du jour écoutent ce message.
 */
export const ouvrirPanneau = (id) => window.dispatchEvent(new CustomEvent("patrium:ouvrir", { detail: id }));
