import { useState } from "react";
import { describe, it, expect } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import RetablirHistorique from "./RetablirHistorique";
import { ToastProvider } from "../lib/ToastContext";

const ABIME = [
  { date: "2026-07-01", valeur: 700, capital: 900, recalcule: true },
  { date: "2026-07-02", valeur: 1005, capital: 1000 },
];
const fichier = (contenu) => new File([JSON.stringify(contenu)], "sauvegarde.json", { type: "application/json" });

function Ecran({ depart }) {
  const [h, setH] = useState(depart);
  return (
    <ToastProvider>
      <RetablirHistorique bourseHistory={h} setBourseHistory={setH} />
      <output data-testid="etat">{JSON.stringify(h.map((p) => p.valeur))}</output>
    </ToastProvider>
  );
}
const etat = () => screen.getByTestId("etat").textContent;
const choisir = (f) => fireEvent.change(screen.getByLabelText("Sauvegarde Patrium"), { target: { files: [f] } });

describe("rétablir l'historique depuis une sauvegarde", () => {
  it("n'écrit rien avant validation, puis se défait d'un clic", async () => {
    render(<Ecran depart={ABIME} />);
    choisir(fichier({ bourseHistory: [{ date: "2026-07-01", valeur: 1000, capital: 1000 }], livrets: [] }));
    const valider = await screen.findByRole("button", { name: "Rétablir ces relevés" });
    expect(etat()).toBe("[700,1005]");
    fireEvent.click(valider);
    await waitFor(() => expect(etat()).toBe("[1000,1005]"));
    fireEvent.click(screen.getByRole("button", { name: /annuler/i }));
    expect(etat()).toBe("[700,1005]");
  });

  it("refuse un fichier qui n'est pas une sauvegarde", async () => {
    render(<Ecran depart={ABIME} />);
    choisir(fichier({ autre: 1 }));
    expect(await screen.findByText(/pas une sauvegarde Patrium/)).toBeInTheDocument();
    expect(etat()).toBe("[700,1005]");
  });

  it("refuse la sauvegarde d'un autre portefeuille", async () => {
    render(<Ecran depart={ABIME} />);
    choisir(fichier({ bourseHistory: ABIME.map((p) => ({ ...p, valeur: 60 })) }));
    expect(await screen.findByText(/ne correspond pas à ton portefeuille/)).toBeInTheDocument();
    expect(etat()).toBe("[700,1005]");
  });

  it("ne s'affiche pas quand rien n'a été recalculé", () => {
    render(<Ecran depart={[ABIME[1]]} />);
    expect(screen.queryByRole("button", { name: /Rétablir depuis/ })).toBeNull();
  });
});
