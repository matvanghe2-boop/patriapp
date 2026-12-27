/** Les pastilles d'opérations de la grande courbe : toutes là, en une seule série. */
import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import GraphePatrimoine from "./GraphePatrimoine";
import { marqueursOperations } from "../../lib/marqueursCourbe";

const jour = (n) => new Date(Date.UTC(2026, 0, 1 + n)).toISOString().slice(0, 10);
const POINTS = Array.from({ length: 60 }, (_, i) => ({ cle: `p${i}`, label: `j${i}`, date: jour(i), value: 1000 + i, poche_bourse: 600 + i, poche_autres: 400 }));
const OPERATIONS = Array.from({ length: 30 }, (_, i) => ({ id: `o${i}`, date: jour(i * 2), type: "ACHAT", asset: `T${i}`, quantity: 1, price: 10 }));
const marqueurs = marqueursOperations(OPERATIONS, POINTS, "value");
const NOTE = { point: POINTS[12], valeur: POINTS[12].value, annotations: [{ id: "a", texte: "Mariage" }] };

const monter = (props) =>
  render(
    <GraphePatrimoine
      donneesCourbe={POINTS} chartData={POINTS} libelleParCle={{}} cleAujourdhui="p59" jalonsObjectifs={[]}
      enPoches={false} decoupage={null} pointRecord={POINTS[59]} marqueurs={marqueurs} marqueursParCle={Object.fromEntries(marqueurs.map((m) => [m.point.cle, m]))}
      groupesAnnotations={[NOTE]} annotationsParCle={{}} {...props}
    />
  ).container;

describe("courbe du patrimoine", () => {
  it.each([
    ["en total", {}],
    ["par poche", { enPoches: true, decoupage: { poches: [], points: POINTS } }],
  ])("%s : une pastille par opération, le record et l'annotation, sans un repère recharts par opération", (_, props) => {
    const page = monter(props);
    const titres = [...page.querySelectorAll("title")].map((t) => t.textContent);
    for (const op of OPERATIONS) expect(titres.filter((t) => t.includes(`Achat ${op.asset} `))).toHaveLength(1);
    expect(titres).toContain("Mariage");
    expect(page.textContent).toContain("Record");
    // De bas en haut : le record, les opérations, les annotations. Sinon le
    // point « Record » cacherait l'opération du même jour.
    const avant = (a, b) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    const legendes = [...page.querySelectorAll("title")];
    const titreNote = legendes.find((t) => t.textContent === "Mariage");
    const ops = legendes.filter((t) => t.textContent.includes("Achat"));
    expect(ops).toHaveLength(OPERATIONS.length);
    const record = page.querySelector(".recharts-reference-dot");
    for (const t of ops) expect([avant(record, t), avant(t, titreNote)]).toEqual([true, true]);
    // Le record et l'annotation, rien d'autre.
    expect(page.querySelectorAll(".recharts-reference-dot")).toHaveLength(2);
  });
});
