import { describe, it, expect } from "vitest";
import { suiviPlan, echeanceDuMois, basculerPause } from "./investissementProgramme";
import { evenementsAgenda, rappelsAgenda } from "./agendaFinancier";
import { elementsAFaire } from "./aFaire";

const PLAN = { id: "p", ticker: "CW8.PA", nom: "Monde", montant: 200, jour: 5, debut: "2026-09-01", actif: true };
const achat = (date, montant = 200) => ({ type: "ACHAT", asset: "CW8.PA", date, quantity: 1, price: montant - 1, fees: 1 });

describe("investissement programmé", () => {
  it("donne la prochaine date et compare prévu et réel", () => {
    expect(suiviPlan(PLAN, [achat("2026-09-05"), achat("2026-10-06", 190)], "2026-11-06")).toEqual({
      prochaine: "2026-12-05", oublie: null, echeances: 3, faites: 2, prevu: 600, reel: 390,
    });
  });

  it("signale l'achat oublié après trois jours, et se tait une fois l'achat au journal", () => {
    expect(suiviPlan(PLAN, [], "2026-09-08").oublie).toBeNull();
    expect(suiviPlan(PLAN, [], "2026-09-09").oublie).toBe("2026-09-05");
    expect(suiviPlan(PLAN, [achat("2026-09-09")], "2026-09-09").oublie).toBeNull();
    expect(suiviPlan({ ...PLAN, actif: false }, [], "2026-09-20")).toMatchObject({ oublie: null, prochaine: null });
  });

  it("ne compte pas les échéances tombées pendant une pause", () => {
    const debut = { ...PLAN, debut: "2026-01-01" };
    const achats = [achat("2026-01-05"), achat("2026-02-05")];
    const enPause = basculerPause(debut, "2026-02-20");
    expect(suiviPlan(enPause, achats, "2026-06-10")).toMatchObject({ prochaine: null, oublie: null, echeances: 2, prevu: 400 });
    const repris = basculerPause(enPause, "2026-09-20");
    expect(repris.actif).toBe(true);
    expect(suiviPlan(repris, achats, "2026-09-20")).toEqual({ prochaine: "2026-10-05", oublie: null, echeances: 2, faites: 2, prevu: 400, reel: 400 });
    // Reprise faite : un oubli est de nouveau signalé, mais pas celui d'avant la pause.
    expect(suiviPlan(repris, achats, "2026-10-09").oublie).toBe("2026-10-05");
    expect(suiviPlan(repris, [achats[0]], "2026-09-20").oublie).toBeNull();
    // Un achat passé malgré la pause compte.
    expect(suiviPlan(repris, [...achats, achat("2026-04-05")], "2026-09-20")).toMatchObject({ echeances: 3, faites: 3 });
  });

  it("rattache un achat à l'échéance la plus proche, d'un mois sur l'autre et d'une année sur l'autre", () => {
    const fin = { ...PLAN, jour: 31, debut: "2026-12-01" };
    expect(echeanceDuMois("2027-02", 31)).toBe("2027-02-28");
    expect(suiviPlan(fin, [achat("2027-01-02")], "2027-01-02")).toMatchObject({ faites: 1, echeances: 1, prochaine: "2027-01-31" });
    // En avance : l'échéance compte, la prochaine est la suivante.
    expect(suiviPlan(fin, [achat("2026-12-29")], "2026-12-29")).toMatchObject({ faites: 1, prevu: 200, prochaine: "2027-01-31" });
  });

  it("commence à la première échéance qui suit la création", () => {
    expect(suiviPlan({ ...PLAN, debut: "2026-09-20" }, [achat("2026-09-05")], "2026-09-21")).toMatchObject({ prochaine: "2026-10-05", echeances: 0, reel: 0 });
    expect(suiviPlan(PLAN, [], "2026-09-05").prochaine).toBe("2026-09-05");
  });

  it("rappelle la veille, puis l'oubli dans « À faire », sans montant", () => {
    const bourse = { positions: [], operations: [], plansInvestissement: [PLAN] };
    const rappels = rappelsAgenda(evenementsAgenda({ aujourdhui: "2026-09-04", bourse }), { aujourdhui: "2026-09-04" });
    expect(rappels.map((r) => r.label)).toEqual(["Demain — Achat prévu : Monde"]);
    const oubli = elementsAFaire({ aujourdhui: "2026-09-12", bourse }).find((e) => e.id === "achat-p-2026-09-05");
    expect(oubli.texte).toMatch(/^Achat prévu le 5 sept\. pas encore au journal : Monde\.$/);
  });
});
