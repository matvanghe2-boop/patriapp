import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";

const fetchCalendarEvents = vi.fn();
vi.mock("../lib/api", async (importOriginal) => ({ ...(await importOriginal()), fetchCalendarEvents: (...a) => fetchCalendarEvents(...a) }));

import { todayIso } from "../lib/finance";
import FilGlobal from "./FilGlobal";

const ilYa = (jours) => todayIso(new Date(Date.now() - jours * 86_400_000));
const annonce = (ticker, type, jours, label) => ({ ticker, name: ticker, type, date: ilYa(jours), label, statut: "confirme", fournisseur: "yahoo", lien: null });
const POSITIONS = [{ ticker: "AI.PA", name: "Air Liquide", quantity: 2 }, { ticker: "SU.PA", name: "Schneider", quantity: 1 }, { ticker: "OLD.PA", name: "Soldée", quantity: 0 }];
const AI = annonce("AI.PA", "Dividende", 3, "Détachement du dividende"), SU = annonce("SU.PA", "Résultats", 10, "Résultats annuels");
const lire = (evenements) => fetchCalendarEvents.mockResolvedValueOnce([{ symbol: "AI.PA", ok: true, events: evenements }]);
const entete = () => screen.getByRole("button", { name: /Actualité de tes lignes/ });
const vus = () => JSON.parse(localStorage.getItem("patrimoine:filGlobalVus") || "{}").cles;

beforeEach(() => {
  localStorage.clear();
  fetchCalendarEvents.mockReset();
});

describe("Marché — actualité de toutes les lignes", () => {
  it("mêle les annonces des lignes détenues, de la plus récente à la plus ancienne, et filtre par type", async () => {
    lire([SU, AI]);
    const onOuvrir = vi.fn();
    render(<FilGlobal positions={POSITIONS} onOuvrir={onOuvrir} />);
    // Seuls les symboles détenus partent, sans rien d'autre.
    expect(fetchCalendarEvents).toHaveBeenCalledWith(["AI.PA", "SU.PA"]);
    await waitFor(() => expect(vus()).toHaveLength(2));
    fireEvent.click(entete());
    const fil = within(screen.getByRole("region", { name: /Annonces de tes lignes/ }));
    expect(fil.getAllByRole("button").map((b) => b.textContent)).toEqual([expect.stringMatching(/^Air Liquide/), expect.stringMatching(/^Schneider/)]);
    // Première visite : rien n'est « nouveau ».
    expect(screen.queryByText(/nouve/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Résultats" }));
    expect(fil.getAllByRole("button")).toHaveLength(1);
    fireEvent.click(fil.getByRole("button", { name: /Schneider/ }));
    expect(onOuvrir).toHaveBeenCalledWith("SU.PA");
  });

  it("signale ce qui est nouveau depuis la dernière visite, jusqu'à ce qu'on l'ait lu", async () => {
    localStorage.setItem("patrimoine:filGlobalVus", JSON.stringify({ cles: [`SU.PA|Résultats|${SU.date}`] }));
    lire([SU, AI, annonce("AI.PA", "Communication", 200, "Vieille annonce")]);
    const { unmount } = render(<FilGlobal positions={POSITIONS} />);
    expect(await screen.findByText("1 nouvelle")).toBeInTheDocument();
    // Repliée, la carte n'a rien montré : la pastille doit revenir.
    expect(vus()).toHaveLength(1);
    fireEvent.click(entete());
    expect(screen.getAllByText("nouveau")).toHaveLength(1);
    await waitFor(() => expect(vus()).toHaveLength(2));
    unmount();
    // Relue moins de six heures après : ni appel, ni pastille.
    render(<FilGlobal positions={POSITIONS} />);
    expect(screen.queryByText(/nouvelle/)).toBeNull();
    expect(fetchCalendarEvents).toHaveBeenCalledTimes(1);
  });

  it("ne montre rien sans ligne détenue", () => {
    const { container } = render(<FilGlobal positions={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
