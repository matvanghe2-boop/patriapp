import { describe, expect, it } from "vitest";
import { concerne, lireFlux } from "./actualites.js";

const article = (titre, plus = "") => `<item><title>${titre}</title><link>https://exemple.test/${encodeURIComponent(titre).slice(0, 20)}</link><pubDate>Mon, 14 Dec 2026 08:00:00 +0000</pubDate>${plus}</item>`;

describe("flux de presse", () => {
  it("garde les articles qui nomment la société, sans doublon", () => {
    const xml = `<rss><channel>${article("Vusion d&#233;voile ses ambitions")}${article("Vusion d&#233;voile ses ambitions")}${article("Proactis SA : assemblée")}</channel></rss>`;
    expect(lireFlux(xml, "VusionGroup S.A.")).toEqual([
      { titre: "Vusion dévoile ses ambitions", lien: expect.stringMatching(/^https:/), date: "2026-12-14" },
    ]);
  });

  it("écarte les avis réglementaires de routine", () => {
    const xml = `<rss>${article("LVMH : Déclaration des transactions sur actions propres")}${article("LVMH : information mensuelle relative au nombre total de droits de vote")}${article("LVMH relève ses prix")}</rss>`;
    expect(lireFlux(xml, "LVMH").map((a) => a.titre)).toEqual(["LVMH relève ses prix"]);
  });

  it("écarte un lien qui n'est pas en https et un article sans date", () => {
    const xml = `<rss><item><title>Altarea</title><link>javascript:alert(1)</link><pubDate>Mon, 14 Dec 2026 08:00:00 +0000</pubDate></item><item><title>Altarea</title><link>https://a.test</link></item></rss>`;
    expect(lireFlux(xml, "Altarea")).toEqual([]);
    expect(lireFlux("", "Altarea")).toEqual([]);
  });

  it("ne confond pas un mot commun avec un nom", () => {
    expect(concerne("La banque centrale relève ses taux", "Banque Exemple")).toBe(false);
    expect(concerne("Exemple relève ses objectifs", "Banque Exemple")).toBe(true);
    expect(concerne("Quoi que ce soit", "")).toBe(false);
  });
});

it("un premier mot courant ne suffit pas à reconnaître une société", () => {
  expect(concerne("Air France annonce une grève", "L'Air Liquide S.A.")).toBe(false);
  expect(concerne("Air Liquide investit dans l'hydrogène", "L'Air Liquide S.A.")).toBe(true);
  expect(concerne("General Motors rappelle des véhicules", "Société Générale Société anonyme")).toBe(false);
  expect(concerne("La Société Générale relève ses objectifs", "Société Générale Société anonyme")).toBe(true);
  expect(concerne("Saint-Gobain cède une filiale", "Compagnie de Saint-Gobain S.A.")).toBe(true);
  expect(concerne("Le Crédit Mutuel recrute", "Crédit Agricole S.A.")).toBe(false);
  expect(concerne("LVMH remanie sa direction", "LVMH Moët Hennessy - Louis Vuitton, Société Européenne")).toBe(true);
});
