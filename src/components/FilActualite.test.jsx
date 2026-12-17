import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const fetchCalendarEvents = vi.fn();
const resumerPublication = vi.fn();
// Les aides pures du module (estCommuniqueDepose) restent les vraies : seuls
// les appels réseau sont simulés.
vi.mock("../lib/api", async (importOriginal) => ({
  ...(await importOriginal()),
  fetchCalendarEvents: (...a) => fetchCalendarEvents(...a),
  resumerPublication: (...a) => resumerPublication(...a),
}));

import { ToastProvider } from "../lib/ToastContext";
import { todayIso } from "../lib/finance";
import FilActualite from "./FilActualite";

const rendre = (ui) => render(<ToastProvider>{ui}</ToastProvider>);

const ilYa = (jours) => todayIso(new Date(Date.now() - jours * 86_400_000));
const dansJours = (jours) => todayIso(new Date(Date.now() + jours * 86_400_000));

const LIEN = "https://fr.ftp.opendatasoft.com/datadila/INFOFI/ACT/2026/11/cp-vusion.pdf";

const evenement = (extra) => ({
  ticker: "VU.PA",
  name: "VusionGroup",
  statut: "confirme",
  fournisseur: "info-financiere",
  lien: null,
  ...extra,
});

const lireStockage = (cle) => JSON.parse(localStorage.getItem(`patrimoine:${cle}`) || "null");
const ecrireStockage = (cle, valeur) => localStorage.setItem(`patrimoine:${cle}`, JSON.stringify(valeur));

/** Le fil est replié par défaut : on le déplie comme l'utilisateur. */
async function deplier() {
  await userEvent.setup().click(await screen.findByRole("button", { name: /Fil d'actualité/ }));
}

beforeEach(() => {
  localStorage.clear();
  fetchCalendarEvents.mockReset();
  resumerPublication.mockReset();
});

describe("FilActualite", () => {
  it("affiche la frise des annonces passées, et seulement elles", async () => {
    fetchCalendarEvents.mockResolvedValue([
      {
        symbol: "VU.PA",
        ok: true,
        events: [
          evenement({ type: "Chiffre d'affaires", date: ilYa(20), label: "Chiffre d'affaires du troisième trimestre", lien: LIEN }),
          evenement({ type: "Dividende", date: ilYa(90), label: "Détachement du dividende", fournisseur: "yahoo" }),
          evenement({ type: "Résultats", date: dansJours(40), label: "Résultats annuels à venir" }),
        ],
      },
    ]);
    rendre(<FilActualite symbole="VU.PA" nom="VusionGroup" />);

    // Replié : une seule ligne, qui dit combien et la dernière.
    expect(await screen.findByText(/2 annonces · dernière le .* : Chiffre d'affaires du troisième trimestre/)).toBeInTheDocument();
    expect(screen.queryByText("Détachement du dividende")).not.toBeInTheDocument();

    await deplier();
    expect(await screen.findByText("Chiffre d'affaires du troisième trimestre")).toBeInTheDocument();
    expect(screen.getByText("Détachement du dividende")).toBeInTheDocument();
    expect(screen.queryByText("Résultats annuels à venir")).not.toBeInTheDocument();
    expect(fetchCalendarEvents).toHaveBeenCalledWith(["VU.PA"]);
    // Gardé pour la prochaine visite.
    await vi.waitFor(() => expect(lireStockage("filActualite")?.["VU.PA"]).toHaveLength(2));
  });

  it("garde le fil mémorisé quand la source ne répond pas", async () => {
    ecrireStockage("filActualite", {
      "VU.PA": [
        { ticker: "VU.PA", type: "Résultats", date: "2025-03-06", label: "Résultats annuels 2024", fournisseur: "info-financiere", lien: null },
      ],
    });
    fetchCalendarEvents.mockRejectedValue(new Error("Calendrier indisponible"));
    rendre(<FilActualite symbole="VU.PA" nom="VusionGroup" />);

    expect(await screen.findByText(/1 annonce · .*Résultats annuels 2024 · source indisponible/)).toBeInTheDocument();
    await deplier();
    expect(await screen.findByText(/source ne répond pas/i)).toBeInTheDocument();
    expect(screen.getByText("Résultats annuels 2024")).toBeInTheDocument();
    expect(lireStockage("filActualite")["VU.PA"]).toHaveLength(1);
  });

  it("montre le résumé d'une annonce déjà résumée", async () => {
    ecrireStockage("publicationsResumees", [
      { id: "p1", ticker: "VU.PA", date: ilYa(19), lien: LIEN, cle: `VU.PA::${LIEN}`, resume: "Activité en hausse de 12 % sur le trimestre." },
    ]);
    fetchCalendarEvents.mockResolvedValue([
      {
        symbol: "VU.PA",
        ok: true,
        events: [evenement({ type: "Chiffre d'affaires", date: ilYa(20), label: "Chiffre d'affaires du troisième trimestre", lien: LIEN })],
      },
    ]);
    rendre(<FilActualite symbole="VU.PA" nom="VusionGroup" />);
    await deplier();

    // Avant la réponse de la source, le résumé s'affiche seul, à sa date ; il
    // rejoint ensuite son annonce. `getByText` échoue s'il apparaît deux fois.
    expect(await screen.findByText("Chiffre d'affaires du troisième trimestre")).toBeInTheDocument();
    expect(screen.getByText("Activité en hausse de 12 % sur le trimestre.")).toBeInTheDocument();
    expect(screen.queryByText("Publication résumée")).not.toBeInTheDocument();
    // Déjà résumée : pas de bouton pour la résumer de nouveau.
    expect(screen.queryByRole("button", { name: /^Résumer l'annonce/ })).not.toBeInTheDocument();
  });

  it("résume une annonce à la demande, jamais d'elle-même", async () => {
    fetchCalendarEvents.mockResolvedValue([
      {
        symbol: "VU.PA",
        ok: true,
        events: [evenement({ type: "Chiffre d'affaires", date: ilYa(20), label: "Chiffre d'affaires du troisième trimestre", lien: LIEN })],
      },
    ]);
    resumerPublication.mockResolvedValue({ disponible: true, resume: "Croissance portée par l'Amérique du Nord.", lien: LIEN, chiffres: [] });
    rendre(<FilActualite symbole="VU.PA" nom="VusionGroup" />);
    await deplier();

    const bouton = await screen.findByRole("button", { name: /^Résumer l'annonce/ });
    expect(resumerPublication).not.toHaveBeenCalled();
    await userEvent.setup().click(bouton);

    expect(await screen.findByText("Croissance portée par l'Amérique du Nord.")).toBeInTheDocument();
    expect(resumerPublication).toHaveBeenCalledWith(expect.objectContaining({ symbole: "VU.PA", url: LIEN }));
    // Rangé avec les autres résumés : le calendrier le retrouve aussi.
    expect(lireStockage("publicationsResumees")[0]).toMatchObject({ ticker: "VU.PA", lien: LIEN });
  });

  it("déplié, garde une hauteur bornée : la frise défile sur place", async () => {
    // Quarante annonces ne doivent pas allonger l'onglet de quarante lignes.
    const annonces = Array.from({ length: 40 }, (_, i) =>
      evenement({ type: "Communication", date: ilYa(i * 3 + 1), label: `Annonce ${i + 1}` })
    );
    fetchCalendarEvents.mockResolvedValue([{ symbol: "VU.PA", ok: true, events: annonces }]);
    rendre(<FilActualite symbole="VU.PA" nom="VusionGroup" />);
    await deplier();

    const zone = await screen.findByRole("region", { name: /Annonces de la société/ });
    expect(zone.className).toMatch(/max-h-\[/);
    expect(zone.className).toMatch(/overflow-y-auto/);
    expect(await screen.findByText("Annonce 40")).toBeInTheDocument();
  });

  it("dit clairement quand aucune annonce n'est connue", async () => {
    fetchCalendarEvents.mockResolvedValue([{ symbol: "XYZ", ok: true, events: [] }]);
    rendre(<FilActualite symbole="XYZ" nom="Société sans dépôts" />);
    expect(await screen.findByText("Aucune annonce connue pour cette valeur")).toBeInTheDocument();
    await deplier();
    expect(await screen.findByText(/Aucune annonce trouvée pour cette valeur/)).toBeInTheDocument();
    // Et dit pourquoi : la couverture des sources est limitée.
    expect(screen.getByText(/ne couvre que/i)).toBeInTheDocument();
  });
});
