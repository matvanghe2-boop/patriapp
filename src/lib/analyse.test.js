import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CLES_CRITERES } from "../../shared/analyse/catalogue.js";
import { ajouterReleve, encoderAnalyse } from "../../shared/analyse/instantane.js";
import { construireReference, noterTitre } from "../../shared/analyse/notation.js";
import { _oublierAnalyse, chargerAnalyse, dossierDuReleve, dossierHorsUnivers, profilPondere, rangerLignes } from "./analyse";
import { construireRappel } from "./useRappelAnalyse";

const univers = (modifier = (t) => t) =>
  Array.from({ length: 40 }, (_, i) => modifier({
    symbole: `T${i}.PA`, nom: `Titre ${i}`, secteur: "Technology", industrie: "Logiciels", pays: "France", devise: "EUR", verse: true,
    mesures: Object.fromEntries(CLES_CRITERES.map((c) => [c, i + 1])),
  }));
// Un mois plus tôt, T20 avait la trésorerie pour payer son dividende et se payait bien moins cher.
const avant = univers((t) => (t.symbole === "T20.PA" ? { ...t, mesures: { ...t.mesures, evEbitda: 1, prixActifNet: 1, perVsPassePct: 1, croissanceImplicitePct: 1 } } : t));
const maintenant = univers((t) => (t.symbole === "T20.PA" ? { ...t, mesures: { ...t.mesures, couvertureDividende: 0.4 } } : t));

const position = (ticker, plus = {}) => ({ id: ticker, ticker, name: `Ligne ${ticker}`, type: "Action", quantity: 731, pru: 87.31, current_price: 91.27, ...plus });
const demandes = [];
const reponses = {};

beforeEach(() => {
  _oublierAnalyse();
  demandes.length = 0;
  const ref = construireReference(maintenant);
  Object.assign(reponses, {
    "/analyse/instantane.json": encoderAnalyse(maintenant, { genereLe: "2026-12-27T06:00:00Z" }),
    "/analyse/precedent.json": encoderAnalyse(avant, { genereLe: "2026-11-29T06:00:00Z" }),
    "/analyse/historique.json": ajouterReleve(null, "2026-12-27", new Map(maintenant.map((t) => [t.symbole, noterTitre(t, ref)]))),
    "/analyse/essai.json": null,
  });
  vi.stubGlobal("fetch", async (url, options) => {
    demandes.push({ url: String(url), corps: options?.body ?? "" });
    const u = new URL(url, "http://x");
    const corps = reponses[u.searchParams.get("action") ?? u.pathname];
    // Vite rend la page d'accueil, en HTML et avec un statut 200, pour un fichier absent.
    return corps ? { ok: true, status: 200, json: async () => corps } : { ok: true, status: 200, json: async () => { throw new SyntaxError("<"); } };
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("relevé d'analyse", () => {
  it("situe une valeur, avec ce qui a changé et la vigilance nouvelle", async () => {
    const d = dossierDuReleve("t20.pa", await chargerAnalyse());
    expect(d.changements[0]).toMatchObject({ famille: "prix" });
    expect(d.alertes.find((a) => a.cle === "couvertureDividende")).toMatchObject({ nouvelle: true });
    expect(d.compareAu).toBe("2026-11-29T06:00:00Z");
    expect(d.historique).toHaveLength(1);
    expect(dossierDuReleve("INCONNU", await chargerAnalyse())).toBeNull();
  });

  it("dit que le relevé manque, puis retente au lieu de rester en échec", async () => {
    const bon = reponses["/analyse/instantane.json"];
    reponses["/analyse/instantane.json"] = null;
    await expect(chargerAnalyse()).rejects.toThrow("indisponible");
    reponses["/analyse/instantane.json"] = bon;
    expect((await chargerAnalyse()).titres.size).toBe(40);
  });

  it("ne compare pas deux relevés de même date : hors ligne, le cache peut mêler deux semaines", async () => {
    reponses["/analyse/precedent.json"] = encoderAnalyse(avant, { genereLe: "2026-12-27T06:00:00Z" });
    expect((await chargerAnalyse()).precedent).toBeNull();
    _oublierAnalyse();
    reponses["/analyse/precedent.json"] = encoderAnalyse(avant, { genereLe: "2027-01-03T06:00:00Z" });
    expect(dossierDuReleve("T20.PA", await chargerAnalyse())).toMatchObject({ changements: [], compareAu: null });
  });

  it("signale un relevé qui n'a pas été refait depuis plus de deux semaines", async () => {
    const maintenant = Date.parse("2027-01-05T12:00:00Z");
    expect((await chargerAnalyse(maintenant)).perime).toBe(false);
    _oublierAnalyse();
    expect((await chargerAnalyse(maintenant + 7 * 86400000)).perime).toBe(true);
  });

  it("n'annonce aucun changement au tout premier relevé", async () => {
    reponses["/analyse/precedent.json"] = null;
    const a = await chargerAnalyse();
    const d = dossierDuReleve("T20.PA", a);
    expect(d).toMatchObject({ changements: [], compareAu: null });
    expect(d.alertes.some((x) => x.nouvelle)).toBe(false);
    expect(construireRappel(rangerLignes([position("T20.PA")], a).societes)).toBeNull();
  });

  it("range fonds, sociétés suivies et valeurs hors univers, sans doublon", async () => {
    const l = rangerLignes([position("T1.PA"), position("T1.PA"), position("AAPL"), position("CW8.PA", { type: "ETF" }), position("T2.PA", { quantity: 0 })], await chargerAnalyse());
    expect(l.societes.map((x) => x.symbole)).toEqual(["T1.PA"]);
    expect(l.horsUnivers.map((x) => x.symbole)).toEqual(["AAPL"]);
    expect(l.fonds.map((x) => x.symbole)).toEqual(["CW8.PA"]);
  });

  it("pondère le profil par la valeur des lignes", async () => {
    const l = rangerLignes([position("T0.PA", { quantity: 3 }), position("T39.PA", { quantity: 1 })], await chargerAnalyse()).societes;
    const [a, b] = l.map((x) => x.dossier.notation[0].note);
    expect(profilPondere(l)[0].note).toBeCloseTo((3 * a + b) / 4, 6);
    expect(profilPondere(l.slice(0, 1))).toBeNull();
  });

  it("deux lignes du même titre pèsent ensemble ; une ligne sans cours ou sans symbole est nommée", async () => {
    const l = rangerLignes([position("T0.PA", { quantity: 1 }), position("T39.PA", { quantity: 1 }), position("T0.PA", { quantity: 2 }), position("T3.PA", { current_price: 0, name: "Sans cours" }), position("", { name: "Sans symbole" }), position("T4.PA", { quantity: 0 })], await chargerAnalyse());
    const [a, b] = l.societes.map((x) => x.dossier.notation[0].note);
    expect(profilPondere(l.societes)[0].note).toBeCloseTo((3 * a + b) / 4, 6);
    expect(l.ignorees).toEqual(["Sans cours", "Sans symbole"]);
  });

  it("prévient en nommant la ligne touchée, puis se tait tant que rien d'autre ne change", async () => {
    const a = await chargerAnalyse();
    const lignes = rangerLignes([position("T20.PA"), position("T5.PA")], a).societes;
    const rappel = construireRappel(lignes);
    expect(rappel).toMatchObject({ type: "analyse", agendaId: rappel.id, label: "Nouvelle vigilance : Ligne T20.PA" });
    expect(construireRappel(lignes.slice(1))).toBeNull();

    // Le dimanche suivant : autre relevé, même comparaison, même constat déjà acquitté.
    _oublierAnalyse();
    reponses["/analyse/instantane.json"] = encoderAnalyse(maintenant, { genereLe: "2027-01-03T06:00:00Z" });
    const suivant = rangerLignes([position("T20.PA"), position("T5.PA")], await chargerAnalyse()).societes;
    expect(construireRappel(suivant, [rappel.id])).toBeNull();
    // Un constat de plus sur une autre ligne : lui seul est annoncé.
    const autre = suivant.map((l) => (l.symbole === "T5.PA" ? { ...l, dossier: { ...l.dossier, compareAu: "2026-11-29T06:00:00Z", alertes: [{ cle: "altman", nouvelle: true }] } } : l));
    expect(construireRappel(autre, [rappel.id]).label).toBe("Nouvelle vigilance : Ligne T5.PA");
  });
});

describe("confidentialité", () => {
  it("aucune requête ne porte une quantité, un prix d'achat, une valeur ou un poids", async () => {
    const a = await chargerAnalyse();
    Object.assign(reponses, { history: [], fx: [{ devise: "USD", ok: true, versEuro: 0.9 }] });
    reponses.fundamentals = { symbole: "AAPL", nom: "Apple", secteur: "Technology", devise: "USD", deviseComptes: "USD", historique: [{ exercice: "2025-12-31" }] };
    const lignes = rangerLignes([position("T1.PA", { these: "raison intime" }), position("AAPL", { quantity: 2193, these: "raison intime" })], a);
    profilPondere(lignes.societes);
    const d = await dossierHorsUnivers("AAPL", a).catch((e) => e);
    expect(d.horsUnivers).toBe(true);
    expect(demandes.length).toBeGreaterThan(5);
    const valeur = 731 * 91.27;
    for (const { url, corps } of demandes) {
      const texte = decodeURIComponent(url) + corps;
      // 731 contre 2193 titres au même cours : un quart et trois quarts du portefeuille.
      for (const secret of ["731", "2193", "87.31", "91.27", String(Math.round(valeur)), "quantity", "pru", "raison", "these", "poids", "0.25", "0.75"]) expect(texte).not.toContain(secret);
    }
    // Le relevé couvre tout l'univers : le télécharger ne dit pas ce qui est détenu.
    expect(demandes.filter((x) => x.url.startsWith("/analyse/")).every((x) => !x.url.includes("T1.PA"))).toBe(true);
  });
});
