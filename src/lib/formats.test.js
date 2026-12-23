import { describe, it, expect, vi, afterEach } from "vitest";
import { nombreFr, dateFr } from "./formats";
import { eur, eurSigne } from "./finance";
import { libelleDate } from "../components/graphiques";

/** Les formateurs gardés doivent rendre EXACTEMENT ce que rendait `toLocaleString`. */
describe("formateurs réutilisés", () => {
  afterEach(() => vi.restoreAllMocks());

  it("écrit les nombres comme toLocaleString", () => {
    for (const options of [
      {}, { style: "currency", currency: "EUR", maximumFractionDigits: 0 }, { minimumFractionDigits: 2, maximumFractionDigits: 2 },
      { signDisplay: "exceptZero" },
    ]) {
      for (const n of [0, -0, 12, -1234.567, 1e9, 0.004, NaN]) {
        expect(nombreFr(n, options)).toBe(n.toLocaleString("fr-FR", options));
      }
    }
  });

  it("écrit les dates comme toLocaleDateString", () => {
    const options = [{ day: "numeric", month: "short" }, { weekday: "long", day: "numeric", month: "long", year: "numeric" }, { month: "long", timeZone: "UTC" }];
    for (const o of options) {
      for (const d of [new Date(2026, 0, 1), new Date(2026, 11, 31, 23, 59), new Date("invalide")]) {
        expect(dateFr(d, o)).toBe(d.toLocaleDateString("fr-FR", o));
      }
    }
  });

  it("ne fabrique qu'un formateur pour mille montants et mille dates", () => {
    eur(1);
    eurSigne(1);
    libelleDate("2026-01-01");
    const nombres = vi.spyOn(Intl, "NumberFormat");
    const dates = vi.spyOn(Intl, "DateTimeFormat");
    const natif = vi.spyOn(Number.prototype, "toLocaleString");
    for (let i = 0; i < 1000; i++) {
      eur(i);
      eurSigne(i);
      libelleDate("2026-03-12");
    }
    expect(nombres).not.toHaveBeenCalled();
    expect(dates).not.toHaveBeenCalled();
    expect(natif).not.toHaveBeenCalled();
  });
});
