import { describe, it, expect } from "vitest";
import { FUSIONS, fusionnerFils } from "./fusions";

const e = (ticker, date, extra = {}) => ({
  ticker, date, type: "Communication", label: `Communiqué du ${date}`, name: null, fournisseur: null, lien: null, ...extra,
});

describe("fusionnerFils", () => {
  it("réunit les annonces des deux appareils, du plus récent au plus ancien", () => {
    const ordinateur = { "VU.PA": [e("VU.PA", "2026-11-05"), e("VU.PA", "2026-02-10")], "AI.PA": [e("AI.PA", "2026-05-01")] };
    const telephone = { "VU.PA": [e("VU.PA", "2026-12-01"), e("VU.PA", "2026-11-05")] };
    const r = fusionnerFils(ordinateur, telephone);
    expect(r["VU.PA"].map((x) => x.date)).toEqual(["2026-12-01", "2026-11-05", "2026-02-10"]);
    expect(r["AI.PA"]).toHaveLength(1);
  });

  it("une même annonce n'apparaît qu'une fois : la version récente gagne, l'ancienne comble les vides", () => {
    const ancienne = { "VU.PA": [e("VU.PA", "2026-11-05", { label: "Ancien titre", lien: "https://exemple.fr/doc.pdf" })] };
    const recente = { "VU.PA": [e("VU.PA", "2026-11-05", { label: "Nouveau titre" })] };
    expect(fusionnerFils(ancienne, recente)["VU.PA"]).toEqual([
      e("VU.PA", "2026-11-05", { label: "Nouveau titre", lien: "https://exemple.fr/doc.pdf" }),
    ]);
  });

  it("rend la version récente elle-même quand l'autre n'apporte rien, et converge des deux côtés", () => {
    const a = { "VU.PA": [e("VU.PA", "2026-11-05"), e("VU.PA", "2026-02-10")] };
    const b = { "VU.PA": [e("VU.PA", "2026-12-01")] };
    const reunie = fusionnerFils(a, b);
    // L'autre appareil reçoit la réunion : il n'a plus rien à renvoyer, l'échange s'arrête là.
    expect(fusionnerFils(b, reunie)).toBe(reunie);
    expect(fusionnerFils(a, reunie)).toBe(reunie);
    expect(fusionnerFils({}, a)).toBe(a);
  });

  it("supporte une version absente ou abîmée", () => {
    const a = { "VU.PA": [e("VU.PA", "2026-11-05")] };
    expect(fusionnerFils(null, a)).toBe(a);
    expect(fusionnerFils(a, null)).toBe(a);
    expect(fusionnerFils({ "VU.PA": "abîmé", "AI.PA": [null] }, a)).toBe(a);
  });

  it("ne concerne que l'archive : une donnée qui se corrige ne se fusionne pas", () => {
    expect(Object.keys(FUSIONS)).toEqual(["filActualite"]);
  });
});
