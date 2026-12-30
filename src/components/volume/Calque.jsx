import { coucher } from "../../lib/rendus";
import { PLACES, adresse } from "./images";

/** Les deux briques des objets rendus : une image à sa place, un texte couché sur une face. */

export const pour100 = (x) => `${x * 100}%`;

/** Un calque à sa place dans l'image ; `decale` : de combien il s'en écarte. */
export function Calque({ objet, nom, decale = [0, 0], annexe = false, ...reste }) {
  const [x, y, w, h] = PLACES[objet].calques[nom];
  return (
    <img
      loading="lazy"
      decoding="async"
      src={adresse(`${objet}-${nom}`)}
      alt=""
      draggable={false}
      data-essentiel={annexe ? undefined : ""}
      {...reste}
      style={{ left: pour100(x + decale[0]), top: pour100(y + decale[1]), width: pour100(w), height: pour100(h) }}
    />
  );
}

/** Un texte dessiné dans un rectangle `l` × `h`, couché sur une face de l'objet. */
export function TextePose({ objet, face, children, l = 120, h = 36 }) {
  const { cadre, [face]: coins } = PLACES[objet];
  const image = [1000, (1000 * cadre[1]) / cadre[0]];
  return (
    <svg viewBox={`0 0 ${image.join(" ")}`} aria-hidden="true">
      <g transform={`matrix(${coucher(coins, l, h, image).join(" ")})`}>{children}</g>
    </svg>
  );
}
