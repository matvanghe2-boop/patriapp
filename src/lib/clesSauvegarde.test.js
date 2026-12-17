import { describe, it, expect } from "vitest";
import { STORAGE_KEYS, CLES_HORS_SAUVEGARDE } from "./PatrimoineContext";

/**
 * Toute donnée gardée par `usePersistentState` doit être SAUVEGARDÉE (export
 * JSON, « Réinitialiser ») ou explicitement écartée, avec sa raison.
 *
 * Oublier une clé dans STORAGE_KEYS est arrivé trois fois : `allocationTarget`,
 * `matelasHistory`, puis les résumés de publications et les dates saisies à la
 * main dans le calendrier. La donnée n'était pas dans la sauvegarde et
 * survivait à une réinitialisation — sans que rien ne le signale.
 */
const sources = import.meta.glob(["../**/*.js", "../**/*.jsx", "!../**/*.test.*"], {
  query: "?raw",
  import: "default",
  eager: true,
});

function clesPersistees() {
  const cles = new Map();
  for (const [fichier, texte] of Object.entries(sources)) {
    for (const m of texte.matchAll(/usePersistentState\(\s*"([A-Za-z0-9_]+)"/g)) {
      if (!cles.has(m[1])) cles.set(m[1], fichier);
    }
  }
  return cles;
}

describe("clés de stockage et sauvegarde", () => {
  it("trouve bien les clés persistées (le relevé lui-même n'est pas vide)", () => {
    expect(clesPersistees().size).toBeGreaterThan(40);
  });

  it("chaque clé persistée est sauvegardée, ou écartée avec une raison", () => {
    const oubliees = [...clesPersistees()]
      .filter(([cle]) => !STORAGE_KEYS.includes(cle) && !(cle in CLES_HORS_SAUVEGARDE))
      .map(([cle, fichier]) => `${cle} (${fichier})`);
    expect(oubliees).toEqual([]);
  });

  it("les résumés et les dates saisies à la main font partie de la sauvegarde", () => {
    expect(STORAGE_KEYS).toContain("publicationsResumees");
    expect(STORAGE_KEYS).toContain("calendrierDatesManuelles");
    expect(STORAGE_KEYS).toContain("filActualite");
  });

  it("une clé écartée l'est pour une raison écrite, et n'est pas aussi sauvegardée", () => {
    for (const [cle, raison] of Object.entries(CLES_HORS_SAUVEGARDE)) {
      expect(typeof raison === "string" && raison.length > 10, cle).toBe(true);
      expect(STORAGE_KEYS, cle).not.toContain(cle);
    }
  });

  it("aucune clé en double dans la sauvegarde", () => {
    expect(new Set(STORAGE_KEYS).size).toBe(STORAGE_KEYS.length);
  });
});
