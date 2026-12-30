/**
 * Les objets en 3D directe, chacun derrière un import à la demande. Les autres
 * sont des images rendues dans Blender (Rendu.jsx).
 *
 * three.js pèse à lui seul plus que tout le premier écran : il n'est téléchargé
 * qu'au moment où un objet approche de l'écran (voir Volume.jsx), et une seule
 * fois. Aucun fichier hors de ce dossier ne doit importer three, le moteur ou
 * une scène (`ecrans.test.jsx` le vérifie).
 */
const FAMILLES = {
  comptes: () => import("./scenes/comptes"),
  bourse: () => import("./scenes/bourse"),
  reperes: () => import("./scenes/reperes"),
  medailles: () => import("./scenes/medailles"),
};

export const SCENES = {
  trieuse: "comptes",
  montagne: "bourse",
  globe: "bourse",
  planetes: "reperes",
  medaille: "medailles",
  vitrine: "medailles",
  grandeMedaille: "medailles",
};

/** Télécharge le moteur puis chaque famille, une à une : à appeler dans un temps mort. */
export async function prechargerVolumes() {
  await import("./moteur");
  for (const charger of Object.values(FAMILLES)) await charger();
}

export async function chargerScene(nom) {
  const [{ creerVue }, scenes] = await Promise.all([import("./moteur"), FAMILLES[SCENES[nom]]()]);
  return { creerVue, definition: scenes[nom] };
}
