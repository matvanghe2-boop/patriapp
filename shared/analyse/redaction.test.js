import { describe, expect, it } from "vitest";
import { CLES_CRITERES } from "./catalogue.js";
import { construireReference, noterTitre } from "./notation.js";
import { MAX_CONSTAT, PROMPT_DOSSIER, constatsDe, controlerRedaction, estConseil, filtrerPhrases, nombresDe, phrases } from "./redaction.js";

const constats = ["Dette nette / EBITDA 3,1×, médiane des comparables 1,4×.", "Croissance : 42 sur 100.", "Dividende : 1 234,5 M€ versés."];

describe("contrôle de la rédaction", () => {
  it("retire une phrase dont un chiffre ne figure pas dans les constats", () => {
    const r = filtrerPhrases("La dette vaut 3,1× l'EBITDA. Elle était de 2,5× l'an dernier. La note de croissance est de 42.", constats);
    expect(r).toEqual({ gardees: ["La dette vaut 3,1× l'EBITDA.", "La note de croissance est de 42."], retirees: 1 });
  });

  it("reconnaît un même nombre écrit autrement, sans rien arrondir", () => {
    expect(nombresDe("1 234,5 et 1234.50 et 3,10")).toEqual(["1234.5", "1234.5", "3.1"]);
    expect(filtrerPhrases("Il a versé 1234,5 millions.", constats).retirees).toBe(0);
    expect(filtrerPhrases("La dette vaut environ 3× l'EBITDA.", constats).retirees).toBe(1);
  });

  it("retire tout conseil, sous ses diverses formes", () => {
    for (const p of [
      "Il faut acheter ce titre.", "Mieux vaut vendre.", "Vendez avant les résultats.", "Tu peux renforcer la ligne.", "C'est une opportunité.",
      "Conserver le titre paraît sage.", "L'action semble sous-évaluée.", "Une action à éviter.", "Notre objectif de cours est clair.", "C'est le bon moment.", "Nous recommandons la prudence.",
      "Achète avant l'été.", "Allège ta ligne.", "Un signal à l'achat.", "Le titre est surévalué.",
    ]) expect(estConseil(p), p).toBe(true);
    // Phrases qui passaient à la relecture du 2026-12-28.
    for (const p of [
      "Il est conseillé d'acquérir ce titre.", "C'est un signal à la vente.", "Gardez vos titres.", "Ce titre est à éviter.", "Il faudrait que tu vendes.",
      "Mieux vaut sortir de cette ligne.", "Prenez position sur ce titre.", "Il est temps de miser sur cette société.",
      "Le prix est attractif.", "C'est une bonne affaire.", "Le cours devrait rebondir.", "Il faut céder ces actions.", "Surveillez la dette.", "Ta ligne souffre.",
    ]) expect(filtrerPhrases(p, []).retirees, p).toBe(1);
    for (const p of ["La dette reste élevée chez Suez.", "La trésorerie ne suffit pas assez souvent à payer le dividende.", "Le niveau de dette est à surveiller.", "La marge tient-elle face à la hausse des coûts ?"]) expect(filtrerPhrases(p, []).retirees, p).toBe(0);
    for (const p of ["Les dirigeants ont déclaré 3 achats.", "Les ventes progressent.", "La société vend des logiciels cher.", "La dette pèse sur le bilan.", "Le marché attend une croissance de 4 %."]) expect(estConseil(p), p).toBe(false);
  });

  it("retire un nombre dont le signe a changé, ou écrit en lettres", () => {
    const c = ["Élan sur douze mois −23,0 %, médiane 5,0 %.", "Bénéfice sur trois ans."];
    const retirees = (p) => filtrerPhrases(p, c).retirees;
    expect(retirees("Le titre a pris +23,0 %.")).toBe(1);
    expect(retirees("Le titre a pris 23,0 %.")).toBe(1);
    expect(retirees("L'élan est de −23,0 %.")).toBe(0);
    expect(retirees("L'élan est de -23,0 %.")).toBe(0);
    expect(retirees("La médiane est de −5,0 %.")).toBe(1);
    expect(retirees("La médiane est de +5,0 %.")).toBe(0);
    for (const p of ["Le titre a perdu dix-huit pour cent.", "La dette a doublé.", "C'est la moitié de la médiane.", "La dette vaut trois fois l'EBITDA."]) expect(retirees(p), p).toBe(1);
    for (const p of ["L'élan sur douze mois recule.", "Le bénéfice sur trois ans tient."]) expect(retirees(p), p).toBe(0);
    expect(nombresDe("2024-2025, T-3 et -4")).toEqual(["2024", "2025", "3", "-4"]);
  });

  it("rend null quand rien ne survit ou que la réponse est illisible", () => {
    expect(controlerRedaction({ synthese: "Achetez. Elle vaut 999 euros." }, constats)).toBeNull();
    expect(controlerRedaction(null, constats)).toBeNull();
    expect(controlerRedaction({ synthese: 12, tensions: "non" }, constats)).toBeNull();
    expect(controlerRedaction({ synthese: "La dette est lourde.", tensions: ["Vaut 77."], aVerifier: ["Le bilan tient-il ?"] }, constats)).toEqual({
      synthese: "La dette est lourde.", tensions: [], aVerifier: ["Le bilan tient-il ?"], retirees: 1,
    });
  });

  it("ne coupe pas un nombre ni un sigle", () => {
    expect(phrases("Altarea S.A. vaut 3,5 fois. Elle distribue.")).toEqual(["Altarea S.A. vaut 3,5 fois.", "Elle distribue."]);
  });
});

it("les constats ne contiennent que des faits publics, courts, et ne conseillent jamais", () => {
  const u = Array.from({ length: 30 }, (_, i) => ({ symbole: `T${i}`, nom: `Titre ${i}`, secteur: "Technology", verse: true, mesures: Object.fromEntries(CLES_CRITERES.map((c) => [c, i])) }));
  const titre = { ...u[29], quantity: 731, pru: 87.31 };
  const l = constatsDe({
    titre, notation: noterTitre(titre, construireReference(u)),
    signaux: { dirigeants: { etat: "ok", achats: { nombre: 9 }, ventes: { nombre: 0 } }, ventesADecouvert: { etat: "panne", raison: "HTTP 503" } },
  });
  expect(l.length).toBeGreaterThan(15);
  expect(l.every((c) => c.length <= MAX_CONSTAT)).toBe(true);
  expect(l.join(" ")).not.toMatch(/731|87[.,]31|quantit|panne/);
  expect(l.join(" ")).toContain("9 achats et 0 ventes");
  expect(l.filter(estConseil)).toEqual([]);
  expect(PROMPT_DOSSIER).toContain("Ne dis jamais d'acheter");
});

it("des déclarations illisibles ne deviennent pas « 0 achat » dans les constats", () => {
  const u = Array.from({ length: 30 }, (_, i) => ({ symbole: `T${i}`, nom: `Titre ${i}`, secteur: "Technology", verse: true, mesures: Object.fromEntries(CLES_CRITERES.map((c) => [c, i])) }));
  const dire = (d) => constatsDe({ titre: u[3], notation: noterTitre(u[3], construireReference(u)), signaux: { dirigeants: { etat: "ok", achats: { nombre: 0 }, ventes: { nombre: 0 }, ...d } } }).filter((c) => /irigeants/.test(c)).join(" ");
  expect(dire({ lues: 0, illisibles: 3 })).toBe("");
  expect(dire({ lues: 4, illisibles: 3 })).toContain("3 déclarations n'ont pas pu être lues");
});
