/**
 * L'import PDF est la route la plus lourde (calcul et mémoire) et restait la
 * seule des trois routes coûteuses ouverte à n'importe qui : un simple `curl`
 * suffisait à la faire tourner en boucle (audit du 2026-12-22).
 */
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

vi.mock("pdf-parse", () => ({ default: vi.fn(async () => ({ text: "Relevé vide" })) }));

import pdfParse from "pdf-parse";
import route from "./parse-pdf.js";
import { _resetRateLimit } from "./_lib/http.js";

const PDF = Buffer.from("%PDF-1.4 contenu").toString("base64");

function appeler(headers = {}) {
  const res = {
    headersSent: false,
    setHeader() {},
    status(c) { res.code = c; return res; },
    json(b) { res.corps = b; return res; },
    end() { return res; },
  };
  return route(
    { method: "POST", url: "/api/parse-pdf", query: {}, headers: { "content-type": "application/json", ...headers }, socket: { remoteAddress: "1.2.3.4" }, body: { data: PDF } },
    res
  ).then(() => res);
}

beforeEach(() => {
  _resetRateLimit();
  pdfParse.mockClear();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const configurer = () => {
  vi.stubEnv("VITE_SUPABASE_URL", "https://test.supabase.co");
  vi.stubEnv("VITE_SUPABASE_ANON_KEY", "cle-anon");
};

describe("/api/parse-pdf — identité", () => {
  it("refuse une requête sans jeton, avant de lire le PDF", async () => {
    configurer();
    const res = await appeler();
    expect(res.code).toBe(401);
    expect(pdfParse).not.toHaveBeenCalled();
  });

  it("refuse un jeton que Supabase ne reconnaît pas", async () => {
    configurer();
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false })));
    const res = await appeler({ authorization: "Bearer perime" });
    expect(res.code).toBe(401);
    expect(pdfParse).not.toHaveBeenCalled();
  });

  it("lit le PDF d'un utilisateur connecté", async () => {
    configurer();
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ id: "u1" }) })));
    const res = await appeler({ authorization: "Bearer bon" });
    expect(res.code).toBe(200);
    expect(pdfParse).toHaveBeenCalledTimes(1);
  });

  it("reste ouvert sans Supabase : l'installation locale n'a pas de compte", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "");
    vi.stubEnv("SUPABASE_URL", "");
    const res = await appeler();
    expect(res.code).toBe(200);
  });
});
