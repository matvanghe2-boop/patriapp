import { describe, expect, it } from "vitest";
import { dimancheDuPoint, pointDeLaSemaine } from "./semaine";
import { rendezVousDeMarche } from "./echeances";

// Dimanche 13 décembre 2026 ; la semaine va du lundi 7 au dimanche 13.
const DIMANCHE = "2026-12-13";
const donnees = {
  patrimoineNet: 10300,
  historyPast: [
    { date: "2026-12-12", value: 10250 },
    { date: "2026-12-06", value: 10000 }, // dernier relevé d'avant la semaine
    { date: "2026-12-01", value: 9000 },
  ],
  operations: [
    { id: "a", type: "DIVIDENDE", asset: "AI.PA", amount: 12.5, date: "2026-12-07" },
    { id: "b", type: "DIVIDENDE", asset: "SU.PA", amount: 7.5, date: "2026-12-13" },
    { id: "c", type: "DIVIDENDE", asset: "VU.PA", amount: 99, date: "2026-12-06" }, // la semaine d'avant
    { id: "d", type: "VERSEMENT", amount: 500, date: "2026-12-08" },
  ],
  contracts: [{ id: "k1", label: "Assurance inventée", date_fin: "2027-01-15", preavis_jours: 30 }], // préavis : 16 décembre
  objectifs: [
    { id: "o1", libelle: "Voyage", cible: 2000, echeance: "2026-12-20" }, // septième jour, compris
    { id: "o2", libelle: "Trop loin", cible: 2000, echeance: "2026-12-21" },
  ],
};

describe("dimancheDuPoint", () => {
  it("parle le dimanche et le lundi, se tait le reste de la semaine", () => {
    expect(dimancheDuPoint("2026-12-13")).toBe(DIMANCHE);
    expect(dimancheDuPoint("2026-12-14")).toBe(DIMANCHE);
    for (const jour of ["2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19"]) expect(dimancheDuPoint(jour)).toBeNull();
  });
});

describe("pointDeLaSemaine", () => {
  it("mesure la variation depuis le dernier relevé d'avant la semaine", () => {
    const { debut, fin, variation } = pointDeLaSemaine(donnees, DIMANCHE);
    expect([debut, fin]).toEqual(["2026-12-07", DIMANCHE]);
    expect(variation).toEqual({ euros: 300, pct: 3, depuis: "2026-12-06" });
  });

  it("lu le lundi, il s'arrête au relevé du dimanche", () => {
    const historyPast = [...donnees.historyPast, { date: DIMANCHE, value: 10200 }];
    expect(pointDeLaSemaine({ ...donnees, historyPast, patrimoineNet: 10900 }, DIMANCHE).variation.euros).toBe(200);
  });

  it("ne compte que les dividendes de la semaine, dimanche compris", () => {
    const { dividendes } = pointDeLaSemaine(donnees, DIMANCHE);
    expect(dividendes.total).toBe(20);
    expect(dividendes.lignes.map((l) => l.actif)).toEqual(["AI.PA", "SU.PA"]);
  });

  it("annonce les échéances des sept jours suivants, dans l'ordre", () => {
    const evenements = [
      { ticker: "AI.PA", type: "dividende", date: "2026-12-18", label: "Dividende Air Liquide" },
      { ticker: "SU.PA", type: "resultats", date: "2026-12-21", label: "Trop loin" },
      { ticker: "VU.PA", type: "resultats", date: "2026-12-13", label: "Déjà passé" },
    ];
    const { echeances } = pointDeLaSemaine({ ...donnees, evenements }, DIMANCHE);
    expect(echeances.map((e) => e.date)).toEqual(["2026-12-16", "2026-12-18", "2026-12-20"]);
    expect(echeances[0].texte).toContain("Assurance inventée");
    expect(echeances[1].texte).toBe("Dividende Air Liquide");
    expect(echeances[2].texte).toContain("Voyage");
  });

  it("lit le calendrier tel qu'il est enregistré : les titres détenus, nommés, et les dates estimées dites", () => {
    // La forme exacte de `calendrierEvenements`, écrite par l'onglet Calendrier.
    const calendrier = [
      { ticker: "AI.PA", name: "Air Liquide", type: "Dividende", date: "2026-12-18", label: "Date ex-dividende", source: "portefeuille" },
      { ticker: "SU.PA", name: "Schneider", type: "Résultats", date: "2026-12-17", label: "Publication des résultats (entre le 2026-12-17 et le 2026-12-20)", fourchette: { debut: "2026-12-17", fin: "2026-12-20" } },
      { ticker: "VU.PA", name: "Suivie seulement", type: "Dividende", date: "2026-12-17", label: "Date ex-dividende", source: "watchlist" },
      { ticker: "MC.PA", name: "Soldée", type: "Dividende", date: "2026-12-17", label: "Date ex-dividende" },
    ];
    const positions = [{ ticker: "AI.PA", quantity: 2 }, { ticker: "SU.PA", quantity: "1,5" }, { ticker: "MC.PA", quantity: 0 }];
    const evenements = rendezVousDeMarche(calendrier, positions);
    expect(evenements.map((e) => e.type)).toEqual(["dividende", "Résultats"]);
    expect(pointDeLaSemaine({ evenements }, DIMANCHE).echeances.map((e) => e.texte)).toEqual([
      "Schneider · Publication des résultats, date estimée",
      "Air Liquide · Date ex-dividende",
    ]);
    expect(rendezVousDeMarche(null, positions)).toEqual([]);
    expect(rendezVousDeMarche(calendrier, undefined)).toEqual([]);
  });

  it("se tait plutôt que de comparer à un relevé trop ancien, ou à rien", () => {
    expect(pointDeLaSemaine({ ...donnees, historyPast: [{ date: "2026-11-20", value: 9000 }] }, DIMANCHE).variation).toBeNull();
    expect(pointDeLaSemaine({ patrimoineNet: 500 }, DIMANCHE)).toMatchObject({ variation: null, dividendes: { total: 0 }, echeances: [] });
  });
});
