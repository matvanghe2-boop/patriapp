import { describe, expect, it } from "vitest";
import { classerResultats } from "./classementRecherche.js";

const r = (symbol, name, type = "EQUITY") => ({ symbol, name, type });
const ordre = (q, liste) => classerResultats(q, liste).map((x) => x.symbol);

describe("classement de la recherche", () => {
  it("place les valeurs européennes avant les américaines", () => {
    const liste = [r("AIR", "AAR Corp."), r("DAL", "Delta Air Lines, Inc."), r("AI.PA", "L'Air Liquide S.A."), r("AIR.PA", "Airbus SE"), r("AF.PA", "Air France-KLM SA")];
    expect(ordre("air", liste)).toEqual(["AI.PA", "AIR.PA", "AF.PA", "AIR", "DAL"]);
    expect(ordre("sap", [r("SAP", "SAP SE"), r("SAP.DE", "SAP SE"), r("SAP.TO", "Saputo Inc.")])).toEqual(["SAP.DE", "SAP", "SAP.TO"]);
  });

  it("garde en tête le ticker américain tapé en entier, sauf devant une européenne du même nom", () => {
    expect(ordre("KO", [r("KOG.OL", "Kongsberg Gruppen ASA"), r("KO", "The Coca-Cola Company"), r("KNEBV.HE", "KONE Oyj")])).toEqual(["KO", "KOG.OL", "KNEBV.HE"]);
    expect(ordre("ai", [r("AI", "C3.ai, Inc."), r("AIR.PA", "Airbus SE"), r("AI.PA", "L'Air Liquide S.A.")])).toEqual(["AI.PA", "AI", "AIR.PA"]);
  });

  it("ne prend pas la ligne allemande d'une société américaine pour une valeur européenne", () => {
    expect(ordre("apple", [r("APC.DE", "Apple Inc."), r("APC.F", "Apple Inc."), r("AAPL", "Apple Inc."), r("AAPL.VI", "Apple Inc.")])[0]).toBe("AAPL");
    expect(ordre("microsoft", [r("MSF.DE", "Microsoft Corporation"), r("MSFT", "Microsoft Corporation")])[0]).toBe("MSFT");
  });

  it("ne remonte qu'une ligne européenne par société, la plus suivie", () => {
    const liste = [r("TTE.PA", "TotalEnergies SE"), r("TTE", "TotalEnergies SE"), r("FP.VI", "TotalEnergies SE"), r("VT", "Vanguard Total World")];
    expect(ordre("total", liste)).toEqual(["TTE.PA", "TTE", "VT", "FP.VI"]);
  });

  it("garde les deux catégories d'actions d'une même place", () => {
    const liste = [r("VOW.DE", "Volkswagen AG"), r("VWAGY", "Volkswagen AG"), r("VOW3.DE", "Volkswagen AG"), r("VOWA.F", "Volkswagen AG")];
    expect(ordre("volkswagen", liste)).toEqual(["VOW.DE", "VOW3.DE", "VWAGY", "VOWA.F"]);
  });

  it("un produit à levier coté en Europe ne passe pas devant la société", () => {
    expect(ordre("tesla", [r("TSLQ.AS", "Leverage Shares -1x Short Tesla ETP", "ETF"), r("TSLA", "Tesla, Inc.")])).toEqual(["TSLA", "TSLQ.AS"]);
  });

  it("un fonds qui porte le mot ne fait pas passer un ticker pour un nom de société", () => {
    const liste = [r("AI", "C3.ai, Inc."), r("GOAI.PA", "Amundi MSCI Robotics & AI UCITS ETF Acc", "ETF")];
    expect(ordre("AI", liste)).toEqual(["AI", "GOAI.PA"]);
  });

  it("renvoie à la fin les options et les contrats à terme, sans doublon, dix lignes au plus", () => {
    const liste = [r("OJ=F", "Orange Juice", "FUTURE"), r("ORA.PA", "Orange S.A."), r("ORA.PA", "Orange S.A."), r("ORKT", "Orangekloud")];
    expect(ordre("orange", liste)).toEqual(["ORA.PA", "ORKT", "OJ=F"]);
    expect(ordre("NQ=F", [r("QQQM", "Invesco"), r("NQ=F", "Nasdaq 100", "FUTURE")])[0]).toBe("NQ=F");
    expect(classerResultats("x", Array.from({ length: 30 }, (_, i) => r(`X${i}`, `X ${i}`)))).toHaveLength(10);
  });
});
