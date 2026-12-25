/**
 * Dans l'application montée : un cours ou un réglage qui bouge ne redessine
 * pas l'écran des livrets, qui ne lit que les comptes. Et chaque écran branché
 * sur une part y trouve bien tout ce qu'il demande.
 */
import { readFileSync } from "node:fs";
import { useLayoutEffect } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, waitFor } from "@testing-library/react";

vi.setConfig({ testTimeout: 60_000 });
vi.mock("./lib/supabaseClient", () => ({ isSupabaseConfigured: false, supabase: null }));
const temoin = vi.hoisted(() => ({ rendus: 0, props: null, tout: null, comptes: null }));
vi.mock("./components/Livrets", () => ({
  default: function LivretsTemoin(props) {
    useLayoutEffect(() => {
      temoin.rendus += 1;
      temoin.props = props;
    });
    return <h1>Livrets témoin</h1>;
  },
}));

import App from "./App.jsx";
import { AuthProvider } from "./lib/AuthContext";
import { ConfirmProvider } from "./lib/ConfirmContext";
import { DEMO_DATASET, PatrimoineProvider, useComptes, usePatrimoine } from "./lib/PatrimoineContext";
import { ToastProvider } from "./lib/ToastContext";

function Sonde() {
  const tout = usePatrimoine();
  const comptes = useComptes();
  useLayoutEffect(() => {
    temoin.tout = tout;
    temoin.comptes = comptes;
  });
  return null;
}

beforeEach(() => {
  localStorage.clear();
  for (const [cle, valeur] of Object.entries(DEMO_DATASET)) localStorage.setItem(`patrimoine:${cle}`, JSON.stringify(valeur));
  window.location.hash = "#/livrets";
  temoin.rendus = 0;
});

/** Les props qu'un écran déstructure dans sa signature. */
const propsDe = (fichier, composant) => {
  const source = readFileSync(`src/components/${fichier}`, "utf8").replace(/\/\/.*$/gm, "");
  const signature = source.match(new RegExp(`export default function ${composant}\\(\\{([\\s\\S]*?)\\}\\) \\{`))[1];
  return [...signature.replace(/=\s*(\[\]|\{\}|null|0|[\w.]+)/g, "").matchAll(/\w+/g)].map((m) => m[0]);
};

describe("écrans branchés sur une part du patrimoine", () => {
  it("un cours ou un réglage ne redessine pas les livrets ; un livret, si", async () => {
    render(
      <AuthProvider>
        <ToastProvider>
          <ConfirmProvider>
            <PatrimoineProvider>
              <Sonde />
              <App />
            </PatrimoineProvider>
          </ConfirmProvider>
        </ToastProvider>
      </AuthProvider>
    );
    await waitFor(() => expect(temoin.rendus).toBeGreaterThan(0), { timeout: 30_000 });
    const depart = temoin.rendus;
    act(() => temoin.tout.setBourseAuto((b) => ({ ...b, positions: b.positions.map((p) => ({ ...p, current_price: p.current_price + 2 })) })));
    act(() => temoin.tout.basculerWidget("positions"));
    act(() => temoin.tout.setSim((s) => ({ ...s, years: 15 })));
    expect(temoin.rendus).toBe(depart);

    act(() => temoin.tout.setLivrets((l) => l.map((x) => ({ ...x, balance: x.balance + 10 }))));
    expect(temoin.rendus).toBe(depart + 1);
    expect(temoin.props.livretsTotal).toBe(temoin.tout.livretsTotal);
  });

  it("Livrets et Abonnements trouvent tout ce qu'ils demandent dans leur part", () => {
    render(<PatrimoineProvider><Sonde /></PatrimoineProvider>);
    const livrets = propsDe("Livrets.jsx", "Livrets");
    const abonnements = propsDe("Abonnements.jsx", "Abonnements");
    expect(livrets).toContain("matelasMoisPrudent");
    expect(abonnements).toContain("setContracts");
    const comptes = Object.keys(temoin.comptes);
    expect(livrets.filter((p) => !comptes.includes(p))).toEqual([]);
    expect(abonnements.filter((p) => ![...comptes, "sim"].includes(p))).toEqual([]);
  });
});
