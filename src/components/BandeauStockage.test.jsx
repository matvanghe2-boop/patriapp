/**
 * Mémoire du navigateur pleine ou bloquée : l'écriture refusée ne se voyait
 * que dans la console. Les modifications disparaissaient au rechargement, sans
 * qu'on ait eu l'occasion de les sauver (audit du 2026-12-22).
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";

vi.mock("../lib/supabaseClient", () => ({ isSupabaseConfigured: false, supabase: null, supabaseConfig: { url: "", anonKey: "" } }));

import BandeauStockage from "./BandeauStockage";
import { usePersistentState, exportAllData, _resetStorageCache } from "../lib/storage";

function Banc({ onExporter }) {
  const [livrets, setLivrets] = usePersistentState("livrets", []);
  return (
    <>
      <BandeauStockage onExporter={onExporter} />
      <button onClick={() => setLivrets((l) => [...l, { id: l.length, name: "Livret A", balance: 100 }])}>Ajouter</button>
      <span>{livrets.length} livret(s)</span>
    </>
  );
}

let plein = false;
beforeEach(() => {
  localStorage.clear();
  _resetStorageCache();
  plein = false;
  const ecrire = Storage.prototype.setItem;
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (cle, valeur) {
    if (plein) throw new DOMException("plein", "QuotaExceededError");
    return ecrire.call(this, cle, valeur);
  });
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

const ajouter = () => act(() => fireEvent.click(screen.getByRole("button", { name: "Ajouter" })));

describe("BandeauStockage", () => {
  it("se tait tant que l'enregistrement marche", () => {
    render(<Banc />);
    ajouter();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("prévient dès qu'une écriture est refusée, et propose l'export", () => {
    const exporter = vi.fn();
    render(<Banc onExporter={exporter} />);
    ajouter();
    plein = true;
    ajouter();
    expect(screen.getByRole("alert")).toHaveTextContent(/pas enregistrées sur cet appareil/);
    fireEvent.click(screen.getByRole("button", { name: /Exporter une sauvegarde/ }));
    expect(exporter).toHaveBeenCalledTimes(1);
  });

  it("l'export contient ce que le navigateur a refusé d'écrire", () => {
    render(<Banc />);
    ajouter();
    plein = true;
    ajouter();
    // Relire le stockage seul aurait rendu l'ancienne version : un livret.
    expect(exportAllData(["livrets"]).livrets).toHaveLength(2);
  });

  it("disparaît quand l'enregistrement repasse", () => {
    render(<Banc />);
    plein = true;
    ajouter();
    expect(screen.getByRole("alert")).toBeInTheDocument();
    plein = false;
    ajouter();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(exportAllData(["livrets"]).livrets).toHaveLength(2);
  });
});
