import { expect, it } from "vitest";
import { lireTextePdf } from "./pdf.js";

// Lus ensemble, 5 documents de LVMH sur 16 échouaient et trois achats manquaient au cumul.
it("lit les documents un par un, et un échec n'arrête pas les suivants", async () => {
  let enCours = 0;
  // Le défaut du vrai lecteur : deux lectures en même temps, et la seconde échoue.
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
