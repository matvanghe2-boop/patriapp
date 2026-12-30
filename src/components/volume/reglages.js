import { useSyncExternalStore } from "react";
import { appareilEconome, effetsVivants } from "../../lib/mouvement";

/**
 * Mode discret et animations, lus sur <body> et <html> comme le fait le moteur
 * 3D : le changement est vu par tous les objets, sans contexte à traverser.
 */
const lire = () =>
  `${document.body.classList.contains("ghost-mode") ? "discret" : ""} ${!effetsVivants() || appareilEconome() ? "calme" : ""}`;

function suivre(prevenir) {
  const guet = new MutationObserver(prevenir);
  guet.observe(document.documentElement, { attributes: true, attributeFilter: ["data-mouvement", "data-effets"] });
  guet.observe(document.body, { attributes: true, attributeFilter: ["class"] });
  return () => guet.disconnect();
}

export function useReglages() {
  const etat = useSyncExternalStore(suivre, lire, () => " calme");
  return { discret: etat.startsWith("discret"), calme: etat.endsWith("calme") };
}
