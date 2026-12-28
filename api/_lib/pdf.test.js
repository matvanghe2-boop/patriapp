import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { expect, it } from "vitest";
import { lireTextePdf } from "./pdf.js";

// Seize lectures d'un coup pèsent sur une petite instance ; un document abîmé ne doit pas bloquer la file.
it("lit les documents un par un, et un échec n'arrête pas les suivants", async () => {
  let enCours = 0;
  const analyser = async (tampon) => {
    const seul = enCours++ === 0;
    await new Promise((r) => setTimeout(r, 2));
    enCours--;
    if (!seul) throw new Error("bad XRef entry");
    if (tampon === "abîmé") throw new Error("document abîmé");
    return { text: `texte de ${tampon}` };
  };
  const lus = await Promise.allSettled(["a", "abîmé", "b", "c"].map((d) => lireTextePdf(d, { analyser })));
  expect(lus.map((l) => l.value ?? l.reason.message)).toEqual(["texte de a", "document abîmé", "texte de b", "texte de c"]);
});

/** Un vrai PDF d'une ligne, avec sa table des positions exacte. */
function petitPdf(texte) {
  const flux = `BT /F1 12 Tf 20 100 Td (${texte}) Tj ET`;
  const objets = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${flux.length} >>\nstream\n${flux}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let corps = "%PDF-1.4\n";
  const positions = objets.map((o, i) => {
    const position = corps.length;
    corps += `${i + 1} 0 obj\n${o}\nendobj\n`;
    return `${String(position).padStart(10, "0")} 00000 n \n`;
  });
  const table = corps.length;
  corps += `xref\n0 6\n0000000000 65535 f \n${positions.join("")}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${table}\n%%EOF`;
  return Buffer.from(corps, "latin1").toString("base64");
}

// En ligne, 10 déclarations de dirigeants sur 12 étaient illisibles, au hasard : le lecteur se trompe d'endroit
// quand Node range un petit fichier dans sa réserve partagée. Lancé dans un Node à part, comme en production :
// sous jsdom, pdf-parse se croit dans un navigateur et attend un worker sans fin.
it("lit de vrais petits PDF à tous les coups", () => {
  const textes = Array.from({ length: 12 }, (_, i) => `Declaration ${i}`);
  const programme = `
    import { readFileSync } from "node:fs";
    import { lireTextePdf } from ${JSON.stringify(pathToFileURL(resolve("api/_lib/pdf.js")).href)};
    const documents = JSON.parse(readFileSync(0, "utf8")).map((d) => Buffer.from(d, "base64"));
    const lus = await Promise.allSettled(documents.map((d) => lireTextePdf(d)));
    process.stdout.write("\\nLUS" + JSON.stringify(lus.map((l) => l.value?.trim() ?? l.reason.message)));
    process.exit(0);`;
  const sortie = execFileSync(process.execPath, ["--input-type=module", "-e", programme], {
    input: JSON.stringify(textes.map(petitPdf)),
    encoding: "utf8",
    timeout: 20_000,
    stdio: ["pipe", "pipe", "ignore"],
  });
  expect(JSON.parse(sortie.split("\nLUS")[1])).toEqual(textes);
});
