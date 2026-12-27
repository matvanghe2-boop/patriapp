import { startTransition, useCallback, useEffect, useState } from "react";
import { calmerLeDecor } from "./decorCalme";

/**
 * L'œil : masquer les montants, tout de suite.
 *
 * Le masquage est une classe sur `<body>`, posée pendant l'appui, sans attendre
 * React. Sur `<body>` et nulle part ailleurs : les fenêtres et le récit y sont
 * rendus, hors de la coquille, et la même classe posée deux fois faisait
 * recalculer tout le style deux fois.
 *
 * Les objets 3D se redessinent juste après : dans la même image, ils la
 * retardaient d'une demi-seconde sur un téléphone.
 *
 * Le reste (icône, titre de l'onglet, pingouin) suit dans une transition.
 *
 * @returns {[boolean, () => void]}
 */
export function useMontantsMasques() {
  const [masques, setMasques] = useState(false);
  const basculer = useCallback(() => {
    calmerLeDecor();
    const suivant = document.body.classList.toggle("ghost-mode");
    startTransition(() => setMasques(suivant));
  }, []);
  useEffect(() => () => document.body.classList.remove("ghost-mode"), []);
  return [masques, basculer];
}
