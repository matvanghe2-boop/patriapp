import { describe, it, expect } from "vitest";
import {
  inclinaisonBalance,
  chargeBalance,
  repartirPieces,
  pasLingots,
  texteGrave,
  serieRelief,
  etatProjection,
  partPayee,
  planetesDuMois,
  dejaPreleve,
  POSITION_ZONES,
  vueDuGlobe,
} from "./volume";
import { ZONES } from "./chiffreAffairesZones";

describe("balance de l'allocation cible", () => {
  it("est à plat sur la cible, et penche du côté de la poche trop lourde", () => {
    expect(inclinaisonBalance({ partBourse: 60, cible: 60 })).toBe(0);
    // Angle positif : le plateau de l'épargne (à gauche) descend.
    expect(inclinaisonBalance({ partBourse: 40, cible: 60 })).toBeGreaterThan(0);
    expect(inclinaisonBalance({ partBourse: 80, cible: 60 })).toBeLessThan(0);
  });

  it("ne se renverse jamais, même très loin de la cible", () => {
    expect(inclinaisonBalance({ partBourse: 0, cible: 100 })).toBe(0.3);
    expect(inclinaisonBalance({ partBourse: 100, cible: 0 })).toBe(-0.3);
  });

  it("charge les plateaux selon les parts, sans laisser vide une poche qui existe", () => {
    expect(chargeBalance(0)).toEqual({ lingots: 9, pieces: 0 });
    expect(chargeBalance(100)).toEqual({ lingots: 0, pieces: 48 });
    expect(chargeBalance(1).pieces).toBeGreaterThanOrEqual(1);
    expect(chargeBalance(99).lingots).toBeGreaterThanOrEqual(1);
  });
});

describe("trieuse de pièces", () => {
  it("remplit chaque tube selon son montant, et montre les plus petits", () => {
    const tubes = repartirPieces([{ montant: 90000 }, { montant: 45000 }, { montant: 10 }]);
    expect(tubes).toEqual([30, 15, 1]);
  });

  it("ne compte pas un montant nul, ni une liste vide", () => {
    expect(repartirPieces([{ montant: 100 }, { montant: 0 }])).toEqual([30, 0]);
    expect(repartirPieces([])).toEqual([]);
  });
});

describe("coffre et lingot", () => {
  it("choisit une valeur ronde par lingot, pour trente lingots au plus", () => {
    expect(pasLingots(22_000)).toEqual({ pas: 1000, nombre: 22 });
    expect(pasLingots(30_000)).toEqual({ pas: 1000, nombre: 30 });
    expect(pasLingots(31_000)).toEqual({ pas: 2000, nombre: 16 });
    expect(pasLingots(450)).toEqual({ pas: 20, nombre: 23 });
    expect(pasLingots(4_000_000).nombre).toBeLessThanOrEqual(30);
    expect(pasLingots(0)).toEqual({ pas: 0, nombre: 0 });
  });

  it("n'écrit aucun montant sur le lingot en mode discret", () => {
    expect(texteGrave(12_345, false)).toMatch(/12\s345\s€/);
    expect(texteGrave(12_345, true)).not.toMatch(/\d/);
  });
});

describe("montagne", () => {
  const releves = [
    { date: "2026-01-01", valeur: 1000, capital: 1000 },
    { date: "2026-01-11", valeur: 1100, capital: 1000 },
    { date: "2026-01-21", valeur: 1500, capital: 1400 },
  ];

  it("répartit les points selon les dates, pas selon leur rang", () => {
    const s = serieRelief(
      [{ ...releves[0] }, { date: "2026-01-02", valeur: 1010, capital: 1000 }, releves[2]],
      21
    );
    expect(s.points).toHaveLength(21);
    expect(s.points[0]).toMatchObject({ date: "2026-01-01", valeur: 1000 });
    expect(s.points[20]).toMatchObject({ date: "2026-01-21", valeur: 1500, capital: 1400 });
    // Au dixième jour, la valeur est au milieu de la longue pente, pas au bout de la première.
    expect(s.points[10].valeur).toBeCloseTo(1010 + (490 * 9) / 19, 5);
  });

  it("garde le jour exact du record, et le tient à part des versements", () => {
    const s = serieRelief(releves, 121);
    expect(s.record).toMatchObject({ date: "2026-01-21", valeur: 1500 });
    expect(s.record.u).toBe(1);
  });

  it("un record la veille d'une baisse ne change pas la valeur lue le dernier jour", () => {
    const jours = Array.from({ length: 366 }, (_, i) =>
      new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10)
    );
    const s = serieRelief(
      jours.map((date, i) => ({ date, valeur: i === 364 ? 25_000 : 17_000, capital: 15_500 }))
    );
    const fin = s.points[120];
    expect(fin).toMatchObject({ date: jours[365], valeur: 17_000, capital: 15_500 });
    // La crête, elle, monte jusqu'au drapeau.
    expect(fin.crete).toBe(25_000);
  });

  it("un jour qui a son relevé affiche ce relevé, même entre deux points", () => {
    const jours = Array.from({ length: 366 }, (_, i) =>
      new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10)
    );
    const suite = jours.map((date, i) => ({
      date,
      valeur: 10_000 + ((i * 7919) % 1000),
      capital: 9_000 + i,
    }));
    const parDate = new Map(suite.map((r) => [r.date, r]));
    for (const p of serieRelief(suite).points) {
      expect(p).toMatchObject({ valeur: parDate.get(p.date).valeur, capital: parDate.get(p.date).capital });
    }
  });

  it("dit quand la valeur passe sous le capital versé", () => {
    const s = serieRelief([releves[0], { date: "2026-01-05", valeur: 800, capital: 1000 }], 11);
    expect(s.points[10].valeur - s.points[10].capital).toBe(-200);
    expect(s.bas).toBeLessThan(800);
  });

  it("renonce sans au moins deux jours différents", () => {
    expect(serieRelief([])).toBeNull();
    expect(serieRelief([releves[0]])).toBeNull();
    expect(serieRelief([releves[0], { ...releves[0] }])).toBeNull();
  });
});

describe("sablier", () => {
  const SERIE = [
    { year: 0, total: 10_000, versed: 10_000 },
    { year: 1, total: 11_600, versed: 11_200 },
    { year: 2, total: 13_300, versed: 12_400 },
  ];

  it("interpole le capital entre deux années", () => {
    expect(etatProjection(SERIE, 0)).toEqual({ total: 10_000, versed: 10_000, interets: 0 });
    expect(etatProjection(SERIE, 0.5).total).toBeCloseTo(10_800, 5);
    expect(etatProjection(SERIE, 0.5).interets).toBeCloseTo(200, 5);
    expect(etatProjection(SERIE, 99).total).toBe(13_300);
    expect(etatProjection([], 3)).toEqual({ total: 0, versed: 0, interets: 0 });
  });
});

describe("maison", () => {
  const pret = { coutTotal: 270_000, apport: 22_000, emprunt: 248_000, tauxPct: 3.5, dureeAns: 20 };

  it("commence à l'apport et finit entière", () => {
    expect(partPayee(pret, 0).part).toBeCloseTo(22_000 / 270_000, 6);
    expect(partPayee(pret, 0).reste).toBeCloseTo(248_000, 2);
    expect(partPayee(pret, 20).part).toBe(1);
    expect(partPayee(pret, 20).reste).toBe(0);
  });

  it("rembourse moins de capital au début qu'à la fin", () => {
    const debut = partPayee(pret, 1).part - partPayee(pret, 0).part;
    const fin = partPayee(pret, 20).part - partPayee(pret, 19).part;
    expect(fin).toBeGreaterThan(debut);
  });

  it("sait compter un prêt à taux zéro et un achat sans emprunt", () => {
    expect(
      partPayee({ coutTotal: 100, apport: 0, emprunt: 100, tauxPct: 0, dureeAns: 10 }, 5).part
    ).toBeCloseTo(0.5, 6);
    expect(partPayee({ coutTotal: 100, apport: 100, emprunt: 0, tauxPct: 3, dureeAns: 20 }, 0)).toEqual({
      part: 1,
      reste: 0,
    });
  });

  it("ne dépasse jamais la maison entière quand l'apport couvre plus que le prix", () => {
    expect(partPayee({ coutTotal: 100, apport: 150, emprunt: 0, tauxPct: 3, dureeAns: 20 }, 0).part).toBe(1);
  });
});

describe("planètes des abonnements", () => {
  const SUBS = [
    { id: "a", label: "Musique", montant: 10, frequence: "mensuelle", prochaine_date: "2026-01-04" },
    { id: "b", label: "Sport", montant: 30, frequence: "mensuelle", prochaine_date: "2026-01-20" },
    {
      id: "c",
      label: "Ancien",
      montant: 50,
      frequence: "mensuelle",
      prochaine_date: "2026-01-10",
      statut: "resilie",
    },
    { id: "d", label: "Sans date", montant: 5, frequence: "mensuelle" },
    { id: "e", label: "Annuel", montant: 60, frequence: "annuelle", prochaine_date: "2027-03-09" },
  ];

  it("range une planète par abonnement payé, au jour de son prélèvement", () => {
    const p = planetesDuMois(SUBS, "2026-12-22");
    expect(p.planetes.map((x) => x.nom)).toEqual(["Musique", "Sport", "Sans date", "Annuel"]);
    expect(p.planetes.map((x) => x.jour)).toEqual([4, 20, null, null]);
    expect(p.autres).toBe(0);
  });

  it("ne garde que les plus chères quand il y en a trop, et dit combien manquent", () => {
    const vingt = Array.from({ length: 20 }, (_, i) => ({
      ...SUBS[0],
      id: `x${i}`,
      label: `N${i}`,
      montant: i + 1,
    }));
    const p = planetesDuMois(vingt, "2026-12-22", 8);
    expect(p.planetes).toHaveLength(8);
    expect(p.planetes.every((x) => x.montant >= 13)).toBe(true);
    expect(p.autres).toBe(12);
  });

  it("additionne ce qui est déjà parti le jour choisi", () => {
    const { prelevements } = planetesDuMois(SUBS, "2026-12-22");
    expect(dejaPreleve(prelevements, 3)).toBe(0);
    expect(dejaPreleve(prelevements, 4)).toBe(10);
    expect(dejaPreleve(prelevements, 31)).toBe(40);
  });
});

describe("globe", () => {
  it("situe chaque zone de l'application", () => {
    for (const zone of ZONES) expect(POSITION_ZONES[zone]).toHaveLength(2);
  });

  it("tourne la zone face au regard", () => {
    expect(vueDuGlobe(0)).toBeCloseTo(-Math.PI / 2, 6);
    expect(vueDuGlobe(-90)).toBeCloseTo(0, 6);
  });
});
