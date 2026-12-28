/** Deux ans de relevés ne doivent pas faire mesurer sept cents étiquettes. */
import { describe, it, expect, vi, afterEach } from "vitest";
import { render } from "@testing-library/react";
import { datesProposees } from "./axeDeDates";
import { serieRelief } from "./volume";
import CourbeValeur from "../components/performance/CourbeValeur";
import { Courbes, Ecart } from "../components/performance/Comparer";
import GraphePatrimoine from "../components/graphes/GraphePatrimoine";
import GrapheVad from "../components/graphes/GrapheVad";
import { ResponsiveContainer } from "recharts";

const jour = (n) => new Date(Date.UTC(2025, 0, 1 + n)).toISOString().slice(0, 10);
const JOURS = Array.from({ length: 700 }, (_, i) => jour(i));
/** Sept cents jours jamais vus : recharts garde en mémoire les textes déjà mesurés. */
const autresJours = (rang) => JOURS.map((_, i) => jour(i + rang * 1000));

afterEach(() => vi.restoreAllMocks());

/** Les textes que recharts pose puis mesure dans la page. */
function textesMesures(rendre) {
  const textes = new Set();
  const origine = Element.prototype.getBoundingClientRect;
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function mesurer() {
    if (this.id !== "recharts_measurement_span") return origine.call(this);
    textes.add(this.textContent);
    // Une étiquette de téléphone : sans largeur crédible, recharts s'arrête à la première.
    return { width: 50, height: 12 };
  });
  const { container } = rendre();
  return { textes: textes.size, etiquettes: container.querySelectorAll(".recharts-xAxis-tick-labels text, .recharts-xAxis text").length };
}

describe("axe de dates d'un long graphique", () => {
  it("propose des dates réparties, première et dernière comprises", () => {
    const d = datesProposees(JOURS);
    expect(d).toHaveLength(40);
    expect([d[0], d.at(-1)]).toEqual([JOURS[0], JOURS.at(-1)]);
    const pas = d.slice(1).map((x, i) => JOURS.indexOf(x) - JOURS.indexOf(d[i]));
    expect(Math.max(...pas) - Math.min(...pas)).toBeLessThanOrEqual(1);
    expect(datesProposees(JOURS.slice(0, 30))).toHaveLength(30);
  });

  it.each([
    ["Performance", () => render(<CourbeValeur releves={autresJours(1).map((date, i) => ({ date, valeur: 1000 + i, capital: 900 }))} relevesPerf={[]} operations={[]} />)],
    ["face aux indices", () => render(<ResponsiveContainer><Courbes donnees={autresJours(2).map((date, i) => ({ date, valeur: 100 + i / 10 }))} indices={[]} /></ResponsiveContainer>)],
    ["écart aux indices", () => render(<ResponsiveContainer><Ecart donnees={autresJours(3).map((date, i) => ({ date, ecart: i / 10 }))} /></ResponsiveContainer>)],
    ["positions vendeuses", () => render(<GrapheVad points={autresJours(5).map((date, i) => ({ date, pct: 1 + i / 700, fonds: [] }))} />)],
    [
      "patrimoine",
      () => {
        const points = autresJours(4).map((date, i) => ({ cle: `p${i}`, date, value: 1000 + i }));
        const libelles = Object.fromEntries(points.map((p) => [p.cle, p.date]));
        return render(
          <GraphePatrimoine donneesCourbe={points} chartData={points} libelleParCle={libelles} jalonsObjectifs={[]} enPoches={false}
            marqueurs={[]} marqueursParCle={{}} groupesAnnotations={[]} annotationsParCle={{}} />
        );
      },
    ],
  ])("%s : quelques dizaines d'étiquettes mesurées, pas une par jour", (_, rendre) => {
    const { textes, etiquettes } = textesMesures(rendre);
    expect(textes).toBeLessThan(70);
    expect(etiquettes).toBeGreaterThan(3);
  });

  it("le relief ne relit pas chaque date à chaque point", () => {
    const lectures = vi.spyOn(Date, "parse");
    serieRelief(JOURS.map((date, i) => ({ date, valeur: 1000 + i, capital: 900 })));
    expect(lectures.mock.calls.length).toBeLessThan(1500);
  });
});
