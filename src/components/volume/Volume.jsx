import { useEffect, useRef, useState } from "react";
import { chargerScene } from "./catalogue";
import { volumePossible } from "./support";
import { quandLibre } from "../../lib/tempsMort";
import Rendu, { estRendu } from "./Rendu";
import "./Volume.css";

/** Distance à l'écran où l'on commence à télécharger l'objet. */
const APPROCHE = "500px 0px";

/**
 * Un objet en volume dans un écran : image rendue dans Blender (Rendu.jsx) quand
 * elle suffit, 3D directe quand il faut tourner autour ou que sa forme même
 * vient des chiffres (montagne, globe, planètes, trieuse, médailles).
 *
 * `scene` est son nom dans catalogue.js, `donnees` ce qu'il montre. La taille
 * vient de la classe `volume-<scene>` (Volume.css) : le cadre l'occupe dès le
 * premier rendu, rien ne bouge quand l'objet arrive.
 *
 * `secours` est montré à la place quand la 3D est impossible, ou qu'elle échoue
 * en route (hors ligne, carte graphique capricieuse). AUCUN CHIFFRE NE DOIT
 * EXISTER SEULEMENT DANS L'OBJET : ils sont écrits à côté, et `libelle` dit à
 * un lecteur d'écran ce que montre l'image. Sans `libelle`, c'est un décor.
 * `children` accompagne l'objet et disparaît avec lui, quand le secours donne
 * déjà les mêmes textes.
 *
 * `surPret(true)` prévient à la première image dessinée, `surPret(false)` si
 * l'objet tombe ensuite en panne ; `surJour` relaie ce que la
 * scène annonce (le jour montré par les planètes).
 */
export default function Volume(props) {
  return estRendu(props.scene) ? <ImageRendue {...props} /> : <VolumeDirect {...props} />;
}

function ImageRendue({ secours = null, children, ...reste }) {
  const [panne, setPanne] = useState(false);
  if (panne) return secours;
  return (
    <>
      <Rendu {...reste} surPanne={() => setPanne(true)} />
      {children}
    </>
  );
}

function VolumeDirect({
  scene,
  donnees,
  libelle,
  className = "",
  secours = null,
  children,
  surPret,
  surJour,
}) {
  const cadre = useRef(null);
  const vue = useRef(null);
  const dernier = useRef({ donnees, surPret, surJour });
  const [possible, setPossible] = useState(volumePossible);

  useEffect(() => {
    dernier.current = { donnees, surPret, surJour };
    vue.current?.maj(donnees);
  });

  useEffect(() => {
    const el = cadre.current;
    if (!possible || !el) return undefined;
    let demonte = false;
    let oublier = null;
    const abandonner = () => {
      if (demonte) return;
      dernier.current.surPret?.(false);
      setPossible(false);
    };
    const monter = async () => {
      try {
        const { creerVue, definition } = await chargerScene(scene);
        if (demonte) return;
        vue.current = creerVue(el, definition, dernier.current.donnees, {
          pret: () => dernier.current.surPret?.(true),
          evenement: (jour) => dernier.current.surJour?.(jour),
          panne: abandonner,
        });
      } catch (e) {
        console.warn(`Objet 3D « ${scene} » indisponible :`, e);
        abandonner();
      }
    };
    const guet = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        guet.disconnect();
        // three.js ne passe pas devant l'écran lui-même : il attend un temps
        // mort, donc le départ de l'écran de chargement.
        oublier = quandLibre(monter, { dAbord: true });
      },
      { rootMargin: APPROCHE }
    );
    guet.observe(el);
    return () => {
      demonte = true;
      guet.disconnect();
      oublier?.();
      vue.current?.detruire();
      vue.current = null;
    };
  }, [scene, possible]);

  if (!possible) return secours;
  return (
    <>
      <div
        ref={cadre}
        className={`volume volume-${scene} ${className}`}
        {...(libelle ? { role: "img", "aria-label": libelle } : { "aria-hidden": "true" })}
      />
      {children}
    </>
  );
}
