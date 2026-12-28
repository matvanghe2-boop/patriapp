import { afterEach, describe, expect, it, vi } from "vitest";
import { _resetCache } from "../http.js";
import { dateFrancaise, evolutionPositions, fonctionDeclarant, lireNotification, lirePositions, operationsDeMarche, operationsDirigeants, positionsOuvertes, resumerOperations } from "./amf.js";

/** Forme d'une notification réelle ; la personne et les chiffres sont inventés. */
const notification = ({ personne = "Camille Exemple, Administrateur", nature = "Acquisition", prix = "160.0000 Euro", volume = "10 834.0000", options = "NON", instrument = "Action" } = {}) => `
2026DD0000001
FR0010282822 - DD000001
22 décembre 2026

NOM /FONCTION DE LA PERSONNE EXERCANT DES RESPONSABILITES DIRIGEANTES OU DE LA
PERSONNE ETROITEMENT LIEE :

${personne}
NOTIFICATION INITIALE / MODIFICATION:

Notification initiale
DETAIL DE LA TRANSACTION

DATE DE LA TRANSACTION : 22 décembre 2026
LIEU DE LA TRANSACTION : Euronext Paris
NATURE DE LA TRANSACTION : ${nature}
DESCRIPTION DE L’INSTRUMENT FINANCIER : ${instrument}
INFORMATION DETAILLEE PAR OPERATION

PRIX UNITAIRE : 1.0000 Euro
VOLUME : 1.0000

INFORMATIONS AGREGEES

PRIX : ${prix}
VOLUME : ${volume}

TRANSACTION LIEE A L’EXERCICE DE PROGRAMMES D’OPTIONS SUR ACTIONS OU SUR UNE ATTRIBUTION
D’ACTIONS GRATUITES OU DE PERFORMANCES : ${options}

2026DD0000001
Individual notification relating to transactions
DATE DE LA TRANSACTION : 22 décembre 2026
NATURE DE LA TRANSACTION : Acquisition
`;

describe("notification d'un dirigeant", () => {
  it("lit l'opération agrégée, une seule fois malgré la version anglaise", () => {
    const n = lireNotification(notification());
    expect(n).toMatchObject({ isin: "FR0010282822", fonction: "Administrateur" });
    expect(n.operations).toEqual([
      { date: "2026-12-22", nature: "Acquisition", prix: 160, volume: 10834, devise: "EUR", montant: 160 * 10834, sens: "achat" },
    ]);
  });

  it("ne prend pas pour un achat ce qui n'est pas une décision au prix du marché", () => {
    const sens = (o) => lireNotification(notification(o)).operations[0].sens;
    expect(sens({ nature: "Cession" })).toBe("vente");
    expect(sens({ nature: "Cession / Sale" })).toBe("vente");
    expect(sens({ nature: "Acquisition d'actions de performance", prix: "0.0000 Euro" })).toBe("autre");
    expect(sens({ options: "OUI" })).toBe("autre");
    expect(sens({ nature: "Echange" })).toBe("autre");
    expect(sens({ instrument: "Option sur action" })).toBe("autre");
  });

  it("ne laisse jamais sortir le nom d'une personne", () => {
    for (const personne of ["Camille Exemple, Administrateur", "Holding X SA, personne morale liée à Camille Exemple, Administrateur", "Holding X SA personne morale liée à Camille Exemple", "Camille Exemple"]) {
      expect(JSON.stringify(lireNotification(notification({ personne })))).not.toMatch(/Camille|Exemple|Holding/);
    }
    expect(fonctionDeclarant("Holding X SA, personne morale liée à Camille Exemple, Administrateur")).toBe("proche : Administrateur");
  });

  it("rend une liste vide sur un document illisible", () => {
    expect(lireNotification("").operations).toEqual([]);
    expect(dateFrancaise("1er août 2026")).toBe("2026-08-01");
    expect(dateFrancaise("22 december 2026")).toBeNull();
  });

  it("cumule les euros et compte à part le reste", () => {
    const ops = [{ sens: "achat", montant: 100, devise: "EUR" }, { sens: "achat", montant: 50, devise: "USD" }, { sens: "vente", montant: 30, devise: "EUR" }, { sens: "autre" }];
    expect(resumerOperations(ops)).toEqual({ achats: { nombre: 2, montant: 100, horsTotal: 1 }, ventes: { nombre: 1, montant: 30, horsTotal: 0 }, autres: 1 });
  });
});

describe("positions vendeuses", () => {
  const csv = [
    '"Detenteur";"LEI";"Emetteur";"Ratio";"code ISIN";"debut";"pub";"fin"',
    '"FONDS A";"L1";"X";"0.65";"FR0000000001";"2026-04-30";"2026-05-01";""',
    '"FONDS A";"L1";"X";"0.55";"FR0000000001";"2026-05-22";"2026-05-25";""',
    '"FONDS B";"L2";"X";"0.9";"FR0000000001";"2026-02-27";"2026-03-02";"2026-10-20"',
    '"FONDS C";"L3";"X";"2.1";"FR0000000001";"2014-12-12";"2014-12-15";""',
    '"FONDS D";"L4";"Y";"1.0";"FR0000000002";"2026-06-01";"2026-06-02";""',
  ].join("\r\n");

  it("garde la dernière ligne de chaque détenteur, sans les positions closes ou oubliées", () => {
    const r = positionsOuvertes(lirePositions(csv), "FR0000000001", Date.parse("2026-12-28"));
    expect(r).toEqual({ totalPct: 0.55, positions: [{ detenteur: "FONDS A", pct: 0.55, depuis: "2026-05-22" }] });
    expect(positionsOuvertes(lirePositions(csv), "FR9999999999").positions).toEqual([]);
  });
});

describe("évolution des positions vendeuses", () => {
  const ligne = (detenteur, ratio, debut, fin = null, isin = "FR0000000001") => ({ detenteur, ratio, isin, debut, fin });
  const le = (jour, lignes, isin = "FR0000000001") => evolutionPositions(lignes, isin, Date.parse(jour));
  const totaux = (h) => h.paliers.map(([date, total]) => [date, total]);

  it("change de palier à chaque déclaration, et retire un fonds repassé sous le seuil", () => {
    const h = le("2026-12-28", [ligne("A", 0.6, "2026-03-02"), ligne("A", 0.8, "2026-04-01"), ligne("B", 1.1, "2026-04-15", "2026-06-10")]);
    expect(totaux(h)).toEqual([["2021-12-28", 0], ["2026-03-02", 0.6], ["2026-04-01", 0.8], ["2026-04-15", 1.9], ["2026-06-10", 0.8]]);
    expect(h.paliers[3][2]).toBe(2);
  });

  it("un fonds sorti puis revenu ne compte pas entre les deux", () => {
    const h = le("2026-12-28", [ligne("A", 0.6, "2026-03-02", "2026-05-04"), ligne("A", 0.7, "2026-09-01")]);
    expect(totaux(h).slice(1)).toEqual([["2026-03-02", 0.6], ["2026-05-04", 0], ["2026-09-01", 0.7]]);
  });

  it("oublie une position jamais refermée au bout de dix-huit mois, comme le total du jour", () => {
    const lignes = [ligne("A", 0.6, "2024-01-01")];
    expect(totaux(le("2026-12-28", lignes)).at(-1)).toEqual(["2025-07-03", 0]);
    expect(positionsOuvertes(lignes, "FR0000000001", Date.parse("2025-07-02")).totalPct).toBe(0.6);
    expect(positionsOuvertes(lignes, "FR0000000001", Date.parse("2025-07-03")).totalPct).toBe(0);
  });

  it("commence cinq ans en arrière avec ce qui était déjà ouvert, et ignore les autres titres", () => {
    const h = le("2026-12-28", [ligne("A", 0.6, "2021-10-01"), ligne("Z", 3, "2026-01-05", null, "FR0000000002")]);
    expect(totaux(h)[0]).toEqual(["2021-12-28", 0.6]);
    expect(le("2026-12-28", [], "FR0000000003").paliers).toEqual([["2021-12-28", 0, 0]]);
  });
});

it("la liste garde les achats et les ventes, même noyés sous des actions gratuites plus récentes", () => {
  const autres = Array.from({ length: 12 }, () => ({ sens: "autre", date: "2026-10-26", montant: 0, devise: "EUR" }));
  const achat = { sens: "achat", date: "2026-02-03", montant: 5e6, devise: "EUR" };
  expect(operationsDeMarche([...autres, achat])).toEqual([achat]);
});

describe("déclarations illisibles", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    _resetCache();
  });
  const societe = { isin: "FR0010282822", nom: "EXEMPLE" };
  const liste = { result: [1, 2, 3].map((i) => ({ datePublication: "2026-12-01T00:00:00Z", documents: [{ path: `2026/2026DD10000${i}/ABCDEF${i}.pdf` }] })) };
  const options = { maintenant: Date.parse("2026-12-28") };

  it("une page de maintenance à la place du PDF compte comme illisible, et n'est pas gardée", async () => {
    let lectures = 0;
    vi.stubGlobal("fetch", async (url) => (String(url).includes("/informations?") ? Response.json(liste) : (lectures++, new Response("<html>Maintenance</html>"))));
    expect(await operationsDirigeants(societe, options)).toMatchObject({ illisibles: 3, lues: 0 });
    await operationsDirigeants(societe, options);
    expect(lectures).toBe(6);
  });

  it("un document sans ISIN lisible ne passe pas pour une absence d'opération", async () => {
    vi.stubGlobal("fetch", async () => Response.json(liste));
    const textes = [notification(), "", notification()];
    const r = await operationsDirigeants(societe, { ...options, lireTexte: async () => textes.pop() });
    expect(r).toMatchObject({ illisibles: 1, lues: 2, achats: { nombre: 2 } });
  });
});

it("un montant en devise ou illisible est compté à part du total en euros", () => {
  const achats = [{ sens: "achat", devise: "EUR", montant: 1000 }, { sens: "achat", devise: "Dollar", montant: 5000 }, { sens: "achat", devise: "EUR", montant: null }];
  expect(resumerOperations(achats).achats).toEqual({ nombre: 3, montant: 1000, horsTotal: 2 });
});
