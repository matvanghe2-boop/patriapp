import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import Notifications from "./Notifications";

const ouvrir = (permission, appliFermee) => {
  vi.stubGlobal("Notification", Object.assign(vi.fn(), { permission, requestPermission: vi.fn() }));
  render(<Notifications setReminders={() => {}} appliFermee={appliFermee} />);
  fireEvent.click(screen.getAllByRole("button")[0]);
  return screen.queryByText(/Alertes de cours/);
};
afterEach(() => vi.unstubAllGlobals());

describe("rappels — alertes appli fermée", () => {
  it("ne promet une alerte que si les notifications sont autorisées", () => {
    expect(ouvrir("granted", "actif")).toHaveTextContent(/vérifiées aussi quand l'appli est fermée/);
  });
  it.each(["default", "denied"])("ne promet rien quand elles sont « %s »", (permission) => {
    expect(ouvrir(permission, "actif")).toBeNull();
    expect(screen.getByRole("button", { name: /Activer les notifications|autorise-les/ })).toBeInTheDocument();
  });
});

describe("rappels — relevé d'analyse", () => {
  it("dit où regarder, et s'acquitte une fois pour toutes comme une date de l'agenda", () => {
    const acquitter = vi.fn();
    const alerte = { id: "analyse-2026-12-27", agendaId: "analyse-2026-12-27", type: "analyse", label: "Nouvelle vigilance : Exemple" };
    render(<Notifications setReminders={() => {}} alertes={[alerte]} onAcquitterAgenda={acquitter} />);
    fireEvent.click(screen.getAllByRole("button")[0]);
    expect(screen.getByText(/PEA & Bourse, onglet Analyse/)).toBeInTheDocument();
    fireEvent.click(screen.getByTitle("Marquer comme fait"));
    expect(acquitter).toHaveBeenCalledWith("analyse-2026-12-27");
    expect(screen.queryByTitle("Supprimer")).toBeNull();
  });
});
