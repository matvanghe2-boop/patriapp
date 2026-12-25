/** L'image à partager : on relit tout ce qu'elle écrit, et on y cherche ce qui n'a rien à y faire. */
import { describe, expect, it } from "vitest";
import { repartitionParEnveloppe } from "./patrimoineParPoche";
import { dessinerPartage, preparerPartage } from "./imagePartage";

const livrets = [
  { id: "l1", name: "Livret A de Lucie", balance: 7421.33, envelope: "Livret" },
  { id: "l2", name: "Épargne Zoé", balance: 1833, envelope: "Livret" },
  { id: "l3", name: "Contrat Boursorama Vie", balance: 15210, envelope: "AV" },
  { id: "l4", name: "Coffre perso", balance: 640, envelope: "Boîte à chaussures" },
];
const bourse = {
  envelope: "PEA",
  positions: [
    { ticker: "CW8.PA", name: "Amundi MSCI World", quantity: 37, pru: 420, current_price: 465.5 },
    { ticker: "AI.PA", name: "Air Liquide", quantity: 13, pru: 160, current_price: 175.2 },
  ],
};
const bourseTotal = 37 * 465.5 + 13 * 175.2;
const cash = 2851;
const historique = [
  { date: "2025-06-01", value: 12345 }, // trop ancien
  { date: "2026-01-10", value: 40000 },
  { date: "2026-05-10", value: 38000 },
  { date: "2026-09-10", value: 43210 },
  { date: "2026-12-20", value: 46000 },
];
const partage = () =>
  preparerPartage({ parEnveloppe: repartitionParEnveloppe({ livrets, bourse, bourseTotal, cash }), historique, aujourdhui: "2026-12-24" });

/** Un contexte 2D qui note ses textes, et la place que chacun prend (0,56 de la taille par lettre, comme Inter). */
const faux = () => {
  const textes = [];
  const places = [];
  const etat = {
    textes, places, createLinearGradient: () => ({ addColorStop() {} }),
    fillText: (t, x, y) => {
      const large = String(t).length * 0.56 * Number(/(\d+)px/.exec(etat.font)[1]);
      textes.push(String(t));
      places.push({ t, y, x0: etat.textAlign === "right" ? x - large : x, x1: etat.textAlign === "right" ? x : x + large });
    },
  };
  return new Proxy(etat, { get: (o, cle) => (cle in o ? o[cle] : () => {}) });
};
const ecrire = (p) => {
  const ctx = faux();
  dessinerPartage(ctx, p);
  return ctx.textes;
};

describe("image à partager", () => {
  it("n'écrit que des catégories, des pourcentages et un indice", () => {
    const textes = ecrire(partage());
    expect(textes).toEqual([
      "Mon patrimoine", "En pourcentages, sans aucun montant",
      "PEA", "41 %", "Assurance-Vie", "32 %", "Livrets réglementés", "20 %", "Liquidités", "6 %", "Autre", "1 %",
      "Évolution sur 11 mois", "Versements compris, 100 au départ", "115",
      "Patrium",
    ]);
  });

  it("ne laisse passer ni montant, ni quantité, ni nom de compte ou de titre", () => {
    const tout = ecrire(partage()).join(" | ");
    const interdits = [
      ...livrets.flatMap((l) => [l.name, l.envelope === "Boîte à chaussures" ? l.envelope : l.name]),
      ...bourse.positions.flatMap((p) => [p.name, p.ticker, String(p.quantity)]),
      "Lucie", "Zoé", "€", "2026", "2025",
    ];
    for (const mot of interdits) expect(tout, mot).not.toContain(mot);

    // Aucun nombre de l'image n'est un montant : tous tiennent entre 0 et l'indice final.
    const nombres = [...tout.replace(/[\s\u202f\u00a0](?=\d{3})/g, "").matchAll(/\d+(?:[.,]\d+)?/g)].map((m) => Number(m[0].replace(",", ".")));
    expect(Math.max(...nombres)).toBeLessThanOrEqual(115);
  });

  it("les données remises au dessin sont déjà anonymes", () => {
    const { parts, indice } = partage();
    expect(parts.reduce((s, p) => s + p.pct, 0)).toBe(100);
    expect(indice.map((p) => p.valeur)).toEqual([100, 95, 108, 115]);
    expect(indice[0].t).toBe(0);
    expect(indice.at(-1).t).toBe(1);
    expect(Object.keys(parts[0]).sort()).toEqual(["categorie", "couleur", "pct"]);
  });

  it("aucun texte n'en touche un autre, ni ne sort de l'image", () => {
    const ctx = faux();
    dessinerPartage(ctx, partage());
    for (const [i, a] of ctx.places.entries()) {
      expect(a.x1, a.t).toBeLessThanOrEqual(1080 - 60);
      for (const b of ctx.places.slice(i + 1)) {
        if (Math.abs(a.y - b.y) < 24) expect(a.x1 <= b.x0 || b.x1 <= a.x0, `« ${a.t} » et « ${b.t} »`).toBe(true);
      }
    }
  });

  it("un tout petit premier relevé n'emporte pas la répartition avec l'indice", () => {
    const historique = [["2026-01-05", 1], ["2026-06-05", 900], ["2026-12-20", 5000]].map(([date, value]) => ({ date, value }));
    const image = preparerPartage({ parEnveloppe: { PEA: 5000 }, historique, aujourdhui: "2026-12-24" });
    expect(image.parts).toHaveLength(1);
    expect(image.indice).toEqual([]);
    expect(ecrire(image).join(" ")).not.toContain("Évolution");
  });

  it("sans patrimoine, pas d'image ; sans historique, la répartition seule", () => {
    expect(preparerPartage({ parEnveloppe: {}, aujourdhui: "2026-12-24" })).toBeNull();
    const seul = preparerPartage({ parEnveloppe: { PEA: 10 }, aujourdhui: "2026-12-24" });
    expect(ecrire(seul).join(" ")).not.toContain("Évolution");
  });
});
