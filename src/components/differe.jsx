import { createContext, lazy, memo, useContext, useEffect, useState } from "react";
import { chercherNouvelleVersion } from "../lib/nouvelleVersion";

/** De quoi redemander un code qui n'est pas arrivé, pour l'écran de secours. */
const Redemander = createContext(null);

/**
 * Un composant dont le code se télécharge à part.
 *
 * `React.lazy` seul attend toujours un tour, même quand le code est déjà
 * là : il montre le squelette, puis le garde jusqu'à 300 ms. Un onglet
 * préchargé passait donc quand même par son squelette. Ici, un code déjà reçu
 * s'affiche du premier coup ; sinon, `React.lazy` prend le relais.
 *
 * Le choix est fait une fois, au montage : en changer en route remonterait
 * l'écran et perdrait ce qui y est saisi.
 *
 * Mémoïsé : l'application entière se redessinait, onglet affiché compris, dès
 * qu'un menu s'ouvrait ou qu'une alerte se vérifiait en arrière-plan.
 *
 * @param {(() => Promise) & { module: object|null }} charger  Voir `garder`, lib/chargeurs.js.
 * @param {React.ComponentType} [Secours]  Affiché à sa place si le code n'arrive pas (réseau
 *   coupé, fichier retiré par une mise en ligne), avec `reessayer` en plus. Sans lui, l'échec
 *   remonte et emporte toute la page.
 */
export function differe(charger, Secours) {
  function Echec(props) {
    const reessayer = useContext(Redemander);
    // `React.lazy` retient un échec pour toujours : le prochain montage repart
    // d'un essai neuf. Pas avant l'affichage, sinon React réessaierait en boucle.
    useEffect(() => {
      essai.enCours = essayer();
    }, []);
    return <Secours {...props} reessayer={reessayer} />;
  }
  const essayer = (demander = charger) => lazy(Secours ? () => demander().catch(() => ({ default: Echec })) : demander);
  // Une mise en ligne a pu retirer ce fichier du serveur : le redemander
  // échouerait toujours. La nouvelle page, elle, a tout son code.
  const rechargerOuCharger = async () => {
    if (!(await chercherNouvelleVersion({ relire: true }))) return charger();
    window.location.reload();
    return new Promise(() => {});
  };
  const essai = { enCours: essayer() };

  return memo(function Differe(props) {
    const [Contenu, setContenu] = useState(() => charger.module?.default ?? essai.enCours);
    const redemander = () => {
      // Créé ici, pas dans `setContenu` : React rejoue la fonction qu'on lui
      // passe tant que le code n'est pas là, et relancerait un essai à chaque fois.
      const neuf = essayer(rechargerOuCharger);
      setContenu(() => neuf);
    };
    return (
      <Redemander.Provider value={redemander}>
        <Contenu {...props} />
      </Redemander.Provider>
    );
  });
}
