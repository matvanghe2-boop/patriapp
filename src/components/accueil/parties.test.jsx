/**
 * Le Dashboard en trois parties.
 *
 * Il faisait plus de dix écrans de téléphone. Le risque d'un découpage est de
 * perdre un bloc en route, ou de casser la disposition que l'utilisateur
 * s'était faite : c'est ce que ces tests surveillent.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";

vi.mock("../../lib/supabaseClient", () => ({ isSupabaseConfigured: false, supabase: null }));

import Dashboard from "../Dashboard";
import { PatrimoineProvider, DEMO_DATASET } from "../../lib/PatrimoineContext";
import { ToastProvider } from "../../lib/ToastContext";
import { ConfirmProvider } from "../../lib/ConfirmContext";
import { BLOCS_DASHBOARD, PARTIES_ACCUEIL, blocsVisibles, deplacer, ordreEffectif } from "../../lib/dispositionDashboard";

vi.setConfig({ testTimeout: 60_000 });

/** Ce que l'écran montrait avant, bloc par bloc : de quoi reconnaître chacun. */
const CONTENU = {
  "Aujourd'hui": {
    vedette: "Patrimoine net", briefing: /^Briefing/, actions: /demande ton attention|À faire/, echeances: "Prochaines échéances",
    kpis: "Patrimoine brut", compte: "Compte courant", sante: "Santé financière", profil: "Profil mensuel",
  },
  "Mon patrimoine": {
    allocation: "Allocation d'actifs globale", origine: "D'où vient ton patrimoine",
    cascade: "Ce qui a fait bouger le patrimoine", remonter: "Remonter le temps",
  },
  "À venir": {
    revenus: "Revenus des 12 prochains mois", objectifs: "Objectifs de patrimoine", passifs: "Passifs / Dettes",
    independance: "Revenus passifs et indépendance", agenda: "Agenda de l'année",
  },
};

// Le briefing se tait sans cours de la veille, « Remonter le temps » sans trois
// mois de relevés : le jeu d'exemple reçoit ici de quoi montrer chaque bloc.
const DONNEES = {
  ...DEMO_DATASET,
  bourse: {
    ...DEMO_DATASET.bourse,
    positions: DEMO_DATASET.bourse.positions.map((p) => ({ ...p, previousClose: p.current_price * 0.98 })),
  },
  historyPast: [1, 2, 3, 4].map((m) => ({ id: `h${m}`, label: `${m}`, value: 36000 + m * 500, date: `2026-0${m}-28` })),
};

const monter = () => {
  for (const [cle, valeur] of Object.entries(DONNEES)) {
    localStorage.setItem(`patrimoine:${cle}`, JSON.stringify(valeur));
  }
  return render(
    <ToastProvider>
      <ConfirmProvider>
        <PatrimoineProvider>
          <Dashboard />
        </PatrimoineProvider>
      </ConfirmProvider>
    </ToastProvider>
  );
};
const barre = () => screen.getByRole("tablist", { name: "Parties du Dashboard" });
const ouvrir = (nom) => fireEvent.click(within(barre()).getByRole("tab", { name: nom }));
const panneau = (nom) => screen.getByRole("tabpanel", { name: nom });

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, "", "#/dashboard");
});
afterEach(() => vi.useRealTimers());

describe("Dashboard en parties", () => {
  it("range chaque bloc d'avant dans une partie, et n'en montre qu'une à la fois", () => {
    expect(PARTIES_ACCUEIL.map((p) => p.libelle)).toEqual(Object.keys(CONTENU));
    expect(Object.values(CONTENU).flatMap(Object.keys).sort()).toEqual(BLOCS_DASHBOARD.map((b) => b.id).sort());

    monter();
    for (const [partie, blocs] of Object.entries(CONTENU)) {
      ouvrir(partie);
      for (const [id, titre] of Object.entries(blocs)) {
        expect(within(panneau(partie)).queryAllByText(titre).length, `${id} dans « ${partie} »`).toBeGreaterThan(0);
      }
      for (const [autre, siens] of Object.entries(CONTENU)) {
        if (autre === partie) continue;
        const premier = Object.values(siens)[0];
        expect(within(panneau(partie)).queryByText(premier)).toBeNull();
      }
    }
  });

  it("annonce les dividendes attendus que l'onglet Calendrier a déjà reçus", () => {
    // Un mercredi : le dimanche et le lundi, le « Point du dimanche » annonce aussi l'événement, une seconde fois.
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-23T10:00:00") });
    const { ticker } = DEMO_DATASET.bourse.positions[0];
    const dans = new Date(Date.now() + 5 * 86_400_000).toLocaleDateString("sv-SE");
    localStorage.setItem("patrimoine:calendrierEvenements", JSON.stringify([
      { ticker, name: "Titre détenu", type: "Dividende", date: dans, label: "Date ex-dividende" },
      { ticker: "ZZZ.PA", name: "Titre suivi", type: "Dividende", date: dans, label: "Date ex-dividende" },
    ]));
    monter();
    expect(screen.getByText("Titre détenu · Date ex-dividende")).toBeInTheDocument();
    expect(screen.queryByText(/Titre suivi/)).toBeNull();
  });

  it("garde la partie dans l'adresse", () => {
    monter();
    ouvrir("À venir");
    expect(window.location.hash).toBe("#/dashboard/avenir");
    ouvrir("Aujourd'hui");
    expect(window.location.hash).toBe("#/dashboard");
  });

  it("s'ouvre sur le patrimoine net, avant tout le reste", () => {
    monter();
    const titres = panneau("Aujourd'hui").textContent;
    expect(titres.indexOf("Patrimoine net")).toBeLessThan(titres.indexOf("Briefing"));
  });

  it("« Personnaliser » montre tous les blocs, rangés par partie", () => {
    monter();
    fireEvent.click(screen.getByRole("button", { name: "Personnaliser" }));
    const fenetre = screen.getByRole("dialog");
    for (const p of PARTIES_ACCUEIL) {
      const liste = within(fenetre).getByRole("region", { name: p.libelle });
      expect(within(liste).getAllByRole("listitem")).toHaveLength(BLOCS_DASHBOARD.filter((b) => b.partie === p.id).length);
    }
    fireEvent.click(within(fenetre).getByRole("button", { name: "Masquer « Santé financière »" }));
    expect(within(panneau("Aujourd'hui")).queryByText("Santé financière")).toBeNull();
  });
});

describe("dispositions déjà enregistrées", () => {
  const ANCIEN = [
    "briefing", "actions", "profil", "vedette", "kpis", "compte", "sante", "independance", "allocation",
    "origine", "cascade", "remonter", "revenus", "objectifs", "passifs", "echeances", "agenda",
  ];

  it("l'ancien ordre d'origine, jamais touché, prend le nouveau", () => {
    expect(ordreEffectif({ ordre: ANCIEN, masques: [] })).toEqual(BLOCS_DASHBOARD.map((b) => b.id));
  });

  it("un ordre choisi garde ses blocs dans le même ordre, partie par partie, et ses blocs masqués", () => {
    const choisi = ["agenda", ...ANCIEN.filter((id) => id !== "agenda")];
    const disposition = { ordre: choisi, masques: ["sante"] };
    expect(blocsVisibles(disposition, "avenir")).toEqual(["agenda", "independance", "revenus", "objectifs", "passifs"]);
    expect(blocsVisibles(disposition, "aujourdhui")).toEqual(["briefing", "actions", "profil", "vedette", "kpis", "compte", "echeances"]);
    expect(PARTIES_ACCUEIL.flatMap((p) => blocsVisibles(disposition, p.id)).sort()).toEqual(blocsVisibles(disposition).sort());
  });

  it("monter un bloc le fait passer devant son voisin d'écran, jamais devant un bloc d'une autre partie", () => {
    const disposition = { ordre: ["agenda", ...ANCIEN.filter((id) => id !== "agenda")], masques: [] };
    // Entre « independance » et « revenus » se trouvent quatre blocs d'une autre partie.
    const monte = deplacer(disposition, "revenus", -1);
    expect(blocsVisibles(monte, "avenir")).toEqual(["agenda", "revenus", "independance", "objectifs", "passifs"]);
  });
});
