import { afterEach, beforeEach, expect, it, vi } from "vitest";

const chaine = vi.hoisted(() => ({ adaptateurs: [] }));
vi.mock("../shared/adaptateursLLM.js", async (original) => ({ ...(await original()), construireChaine: () => chaine.adaptateurs }));
const { default: route } = await import("./resume.js");

const constats = ["Dette nette / EBITDA 3,1×, médiane 1,4×.", "Croissance : 42 sur 100."];
let adresse = 0;
async function demander(body, headers = {}) {
  const res = { statut: 200, entetes: {}, setHeader() {}, status(c) { this.statut = c; return this; }, json(o) { this.corps = o; return this; }, end() { return this; } };
  await route({ method: "POST", headers: { "x-forwarded-for": `10.0.0.${++adresse}`, ...headers }, query: {}, socket: {}, body: { mode: "dossier", symbole: "T.PA", constats, ...body } }, res);
  return res;
}
const modele = (contenu) => ({ nom: "essai", envoyer: vi.fn(async () => ({ contenu })) });

beforeEach(() => {
  for (const cle of ["SUPABASE_URL", "VITE_SUPABASE_URL", "SUPABASE_ANON_KEY", "VITE_SUPABASE_ANON_KEY"]) vi.stubEnv(cle, "");
  chaine.adaptateurs = [];
});
afterEach(() => vi.unstubAllEnvs());

it("sans modèle, le dit sans échouer", async () => {
  const r = await demander();
  expect(r.statut).toBe(200);
  expect(r.corps.disponible).toBe(false);
});

it("retire le chiffre inventé et le conseil avant de répondre", async () => {
  chaine.adaptateurs = [modele(JSON.stringify({ synthese: "La dette vaut 3,1× l'EBITDA. Le bénéfice a pris 18 %. Mieux vaut vendre.", tensions: [], aVerifier: [] }))];
  const { corps } = await demander();
  expect(corps).toMatchObject({ disponible: true, synthese: "La dette vaut 3,1× l'EBITDA.", retirees: 2 });
});

it("passe au modèle suivant quand le premier échoue ou n'écrit rien de vérifiable", async () => {
  const mort = { nom: "mort", envoyer: vi.fn(async () => { throw new Error("quota"); }) };
  chaine.adaptateurs = [mort, modele('{"synthese":"Achetez."}'), modele('{"synthese":"La croissance est notée 42."}')];
  expect((await demander()).corps.synthese).toBe("La croissance est notée 42.");
  expect(mort.envoyer).toHaveBeenCalledOnce();
});

it("refuse des constats absents, trop longs ou trop nombreux, sans appeler le modèle", async () => {
  chaine.adaptateurs = [modele("{}")];
  for (const mauvais of [undefined, [], ["x".repeat(400)], Array(61).fill("a"), [{ a: 1 }]]) expect((await demander({ constats: mauvais })).statut).toBe(400);
  expect((await demander({ symbole: "" })).statut).toBe(400);
  expect(chaine.adaptateurs[0].envoyer).not.toHaveBeenCalled();
});

it("exige un compte dès que Supabase est configuré", async () => {
  vi.stubEnv("SUPABASE_URL", "https://exemple.test");
  vi.stubEnv("SUPABASE_ANON_KEY", "cle-de-test");
  expect((await demander()).statut).toBe(401);
});
