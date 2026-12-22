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
