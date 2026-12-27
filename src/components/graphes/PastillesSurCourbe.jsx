import { DefaultZIndexes, ZIndexLayer, useXAxisScale, useYAxisScale } from "recharts";

/**
 * Toutes les pastilles d'opérations d'une courbe, en un seul élément du
 * graphique : un repère recharts chacune le faisait recalculer à chaque opération.
 *
 * À placer dans le graphique là où étaient les repères : même couche qu'eux, et
 * dessinées dans l'ordre reçu. Des pastilles voisines se recouvrent : un autre
 * ordre cacherait un dividende sous l'achat du lendemain.
 *
 * @param {Array<{valeur: number}>} marqueurs
 * @param {(marqueur: object) => string} abscisse  Sa place sur l'axe, unique.
 * @param {React.ComponentType<{cx: number, cy: number, marqueur: object}>} Forme
 */
export default function PastillesSurCourbe({ marqueurs, abscisse, Forme }) {
  const x = useXAxisScale();
  const y = useYAxisScale();
  if (!x || !y) return null;
  return (
    <ZIndexLayer zIndex={DefaultZIndexes.scatter}>
      {marqueurs.map((m) => <Forme key={abscisse(m)} cx={x(abscisse(m))} cy={y(m.valeur)} marqueur={m} />)}
    </ZIndexLayer>
  );
}
