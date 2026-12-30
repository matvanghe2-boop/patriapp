/** Les icônes déclarées existent, à la taille annoncée, et la barre d'onglet a un dessin net. */
import { existsSync, readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";

const taillePng = (chemin) => {
  const o = readFileSync(chemin);
  expect(o.toString("latin1", 1, 4)).toBe("PNG");
  return [o.readUInt32BE(16), o.readUInt32BE(20)];
};

describe("icônes", () => {
  const page = readFileSync("index.html", "utf8");
  const { icons } = JSON.parse(readFileSync("public/manifest.json", "utf8"));

  it("le manifeste annonce de vraies tailles, dont une icône maskable et une d'une seule couleur", () => {
    for (const i of icons) {
      if (i.type === "image/png") expect(taillePng(`public${i.src}`).join("x")).toBe(i.sizes);
      else expect(existsSync(`public${i.src}`)).toBe(true);
    }
    const usages = icons.map((i) => i.purpose);
    expect(usages).toEqual(expect.arrayContaining(["any", "maskable", "monochrome"]));
  });

  it("la page désigne un dessin vectoriel, un favicon de secours et l'icône iPhone", () => {
    const liens = [...page.matchAll(/<link rel="(icon|apple-touch-icon)"[^>]*href="([^"]+)"/g)].map((m) => m[2]);
    expect(liens).toEqual(["/favicon.ico", "/logo.svg", "/apple-touch-icon.png"]);
    for (const l of liens) expect(existsSync(`public${l}`)).toBe(true);
    expect(taillePng("public/apple-touch-icon.png")).toEqual([180, 180]);
    // Trois tailles dans le .ico : 48, 32 et 16.
    const ico = readFileSync("public/favicon.ico");
    expect([0, 1, 2].map((i) => ico[6 + i * 16]).sort((a, b) => a - b)).toEqual([16, 32, 48]);
  });
});
