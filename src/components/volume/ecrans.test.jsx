/**
 * Les objets 3D dans leurs écrans.
 *
 * Un objet en volume remplace des cartes chiffrées : ces tests vérifient qu'il
 * reçoit les vrais chiffres de l'écran, qu'aucun chiffre n'a disparu avec les
 * cartes remplacées, et que sans carte graphique l'écran garde tout.
 *
 * La 3D elle-même n'existe pas dans jsdom : `Volume` est remplacé par un
 * témoin qui retient ce qu'on lui demande de montrer.
 */
import { readFileSync } from "node:fs";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";

const temoin = vi.hoisted(() => ({ possible: true, vues: {}, props: {} }));

vi.mock("../../lib/supabaseClient", () => ({ isSupabaseConfigured: false, supabase: null }));
vi.mock("./support", () => ({ volumePossible: () => temoin.possible }));
vi.mock("./Volume", () => ({
  default: function Temoin({ scene, donnees, libelle, secours = null, children, ...reste }) {
    if (!temoin.possible) return secours;
    temoin.vues[scene] = donnees;
    temoin.props[scene] = reste;
    return (
      <>
        <div data-testid={`volume-${scene}`} {...(libelle ? { role: "img", "aria-label": libelle } : {})} />
        {children}
      </>
    );
  },
}));

import App from "../../App.jsx";
import { AuthProvider } from "../../lib/AuthContext";
import { PatrimoineProvider, DEMO_DATASET } from "../../lib/PatrimoineContext";
import { ToastProvider } from "../../lib/ToastContext";
import { ConfirmProvider } from "../../lib/ConfirmContext";
import AllocationTarget from "../AllocationCible";
import { FluxMois } from "../AnalyseCompte";
import CourbeValeur from "../performance/CourbeValeur";
import { ExpositionParZone } from "../SantePortefeuille";
import Immobilier from "../Immobilier";
import Medaille from "../badges/Medaille";

vi.setConfig({ testTimeout: 60_000 });

beforeEach(() => {
  temoin.possible = true;
  temoin.vues = {};
  temoin.props = {};
  localStorage.clear();
  localStorage.setItem("patrimoine:modeLocal", "true");
});

/** Ouvre l'application entière sur un onglet, avec le jeu d'exemple. */
async function ouvrir(onglet, titre, plus = {}) {
  for (const [cle, valeur] of Object.entries({ ...DEMO_DATASET, ...plus })) {
    localStorage.setItem(`patrimoine:${cle}`, JSON.stringify(valeur));
  }
  window.location.hash = `#/${onglet}`;
  const vue = render(
    <AuthProvider>
      <ToastProvider>
        <ConfirmProvider>
          <PatrimoineProvider>
            <App />
          </PatrimoineProvider>
        </ConfirmProvider>
      </ToastProvider>
    </AuthProvider>
  );
  await screen.findByRole("heading", { level: 1, name: titre }, { timeout: 40_000 });
  return vue;
}

const nombre = (texte) => Number(texte.replace(/[^\d,-]/g, "").replace(",", "."));
/** Le texte de la page, espaces insécables ramenées à des espaces. */
const texte = (el = document.body) => el.textContent.replace(/[\u00a0\u202f]/g, " ");

describe("Accueil", () => {
  it("la balance pèse l'épargne et la bourse, face à la cible", () => {
    render(
      <AllocationTarget target={{ bourse: 60 }} setTarget={() => {}} livretsTotal={6000} bourseTotal={4000} />
    );
    expect(temoin.vues.balance).toEqual({ partBourse: 40, cible: 60 });
    expect(texte()).toMatch(/Épargne sécurisée.*60 %.*40 %/);
    expect(texte()).toMatch(/Bourse \(PEA\).*40 %.*60 %/);
  });

  it("sans 3D, les deux barres sont là, avec les mêmes pourcentages", () => {
    temoin.possible = false;
    const { container } = render(
      <AllocationTarget target={{ bourse: 60 }} setTarget={() => {}} livretsTotal={6000} bourseTotal={4000} />
    );
    expect(container.querySelectorAll('[style*="width: 40%"], [style*="width: 60%"]')).toHaveLength(4);
    expect(texte()).toMatch(/Bourse \(PEA\).*40 %.*60 %/);
  });

  it("le lingot porte le patrimoine brut, la tirelire suit l'épargne du mois", async () => {
    await ouvrir("dashboard", /dashboard/i);
    const carte = screen.getByText("Patrimoine brut").closest(".carte-standard, [class*='carte-']");
    expect(within(carte).getByTestId("volume-lingot")).toBeInTheDocument();
    expect(Math.round(temoin.vues.lingot.montant)).toBe(
      nombre(carte.querySelector(".font-display").textContent)
    );
    expect(temoin.vues.tirelire).toEqual({ epargne: 900 });
  });
});

describe("Compte courant", () => {
  const op = (id, montant, categorie, famille = "depense") => ({
    id,
    date: "2026-09-10",
    montant,
    categorie,
    famille,
  });
  const OPERATIONS = [
    op("a", 200_000, "salaire", "revenu"),
    op("b", -60_000, "courses"),
    op("c", -20_000, "restaurant"),
  ];

  it("la trieuse a un tube par destination, avec son montant", () => {
    render(<FluxMois enrichies={OPERATIONS} mois="2026-09" />);
    const { tubes } = temoin.vues.trieuse;
    expect(tubes.map((t) => t.montant)).toEqual([600, 200, 1200]);
    expect(new Set(tubes.map((t) => t.couleur)).size).toBe(3);
    // Les listes chiffrées restent dessous.
    expect(screen.getByText("Sorties")).toBeInTheDocument();
  });

  it("sans 3D, les rubans reviennent", () => {
    temoin.possible = false;
    const { container } = render(<FluxMois enrichies={OPERATIONS} mois="2026-09" />);
    expect(container.querySelectorAll(".ruban").length).toBeGreaterThan(2);
  });
});

describe("Livrets", () => {
  for (const possible of [true, false]) {
    it(`le coffre réunit deux cartes sans perdre un chiffre (${possible ? "avec" : "sans"} 3D)`, async () => {
      temoin.possible = possible;
      await ouvrir("livrets", /livrets/i);
      if (possible) {
        expect(temoin.vues.coffre).toEqual({ total: 22000 });
        // La porte se ferme en mode discret et sans épargne : le libellé ne la dit pas ouverte.
        expect(screen.getByTestId("volume-coffre")).toHaveAccessibleName(/coffre/i);
        expect(screen.getByTestId("volume-coffre")).not.toHaveAccessibleName(/ouvert/i);
      }
      const page = texte();
      for (const attendu of [
        /Total épargne sécurisée/,
        /22 000 €/,
        /Taux moyen 2,25 %/,
        /Après inflation/,
        /de pouvoir d'achat par an/,
        /Intérêts estimés/,
        /494 €/,
        /41 € \/ mois/,
        /à la quinzaine/,
        /Matelas de sécurité/,
      ]) {
        expect(page).toMatch(attendu);
      }
    });
  }
});

describe("Performance", () => {
  const RELEVES = [
    { date: "2026-01-01", valeur: 1000, capital: 1000 },
    { date: "2026-03-01", valeur: 1500, capital: 1200 },
    { date: "2026-06-01", valeur: 1400, capital: 1200 },
  ];
  const monter = () => render(<CourbeValeur releves={RELEVES} relevesPerf={RELEVES} operations={[]} />);

  it("« Relief » échange la courbe contre la montagne, avec le versé et le gagné du jour choisi", () => {
    monter();
    expect(screen.queryByTestId("volume-montagne")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Relief" }));
    expect(temoin.vues.montagne.relief.record.date).toBe("2026-03-01");
    expect(temoin.vues.montagne.curseur.u).toBe(1);
    expect(texte()).toMatch(/Versé 1 200 €/);
    expect(texte()).toMatch(/Gagné \+200 €/);
    // Le record est aussi écrit hors de l'objet, dont les étiquettes ne se lisent pas à voix haute.
    expect(screen.getByText(/^Record/)).toHaveTextContent(/Record de 1\s500\s€ le 1 mars 26/);
    expect(within(screen.getByText(/^Record/)).getByText(/500/)).toHaveClass("ghost-blur");

    fireEvent.change(screen.getByRole("slider", { name: /date/i }), { target: { value: "0" } });
    expect(temoin.vues.montagne.curseur.u).toBe(0);
    expect(texte()).toMatch(/Versé 1 000 €/);

    fireEvent.click(screen.getByRole("button", { name: "Courbe" }));
    expect(screen.queryByTestId("volume-montagne")).toBeNull();
  });

  it("sans 3D, il n'y a que la courbe, sans bouton inutile", () => {
    temoin.possible = false;
    monter();
    expect(screen.queryByRole("button", { name: "Relief" })).toBeNull();
  });
});

describe("Analyse", () => {
  const EXPO = {
    zones: [
      { nom: "Amériques", part: 60 },
      { nom: "France", part: 30 },
      { nom: "Asie-Pacifique", part: 10 },
    ],
    societes: [],
    estimations: [],
    partEstimee: 0,
    partChiffreAffaires: 0,
    partSiege: 0,
    partCotation: 0,
    partInconnue: 0,
  };

  it("toucher une zone tourne le globe jusqu'à elle", () => {
    render(<ExpositionParZone expo={EXPO} />);
    expect(temoin.vues.globe.choisie).toBe("Amériques");
    expect(temoin.vues.globe.zones.map((z) => [z.nom, z.part])).toEqual(
      EXPO.zones.map((z) => [z.nom, z.part])
    );
    fireEvent.click(screen.getByRole("button", { name: /France/ }));
    expect(temoin.vues.globe.choisie).toBe("France");
    expect(screen.getByRole("button", { name: /France/ })).toHaveAttribute("aria-pressed", "true");
  });

  it("sans 3D, les barres suffisent, sans boutons", () => {
    temoin.possible = false;
    render(<ExpositionParZone expo={EXPO} />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(texte()).toMatch(/France30 %/);
  });
});

describe("Simulation", () => {
  for (const possible of [true, false]) {
    it(`le sablier réunit les résultats, et remonte les années (${possible ? "avec" : "sans"} 3D)`, async () => {
      temoin.possible = possible;
      await ouvrir("simulation", /simulation|projection/i);
      const carte = screen.getByRole("region", { name: "Résultat de la projection" });
      const lire = () =>
        ["valeur-finale", "total-verse", "interets"].map((id) =>
          nombre(within(carte).getByTestId(id).textContent)
        );
      const [total, verse, interets] = lire();
      expect(Math.abs(total - verse - interets)).toBeLessThanOrEqual(1);
      expect(texte(carte)).toMatch(/du capital versé/);
      const annees = within(carte).getByRole("slider");
      expect(annees.value).toBe(annees.max);
      if (possible) {
        const { serie, annee } = temoin.vues.sablier;
        expect(annee).toBe(Number(annees.max));
        expect(serie[annee].total).toBe(total);
      }
      fireEvent.change(annees, { target: { value: "1" } });
      expect(lire()[0]).toBeLessThan(total);
      if (possible) expect(temoin.vues.sablier.annee).toBe(1);
    });
  }

  const IMMO = {
    prix_achat: 200_000,
    frais_notaire_pct: 8,
    taux_interet: 3,
    apport_manuel: 16_000,
    inclure_livrets: true,
    inclure_bourse: false,
    revenus_foyer: 6000,
  };
  const maison = () =>
    render(
      <ToastProvider>
        <Immobilier
          immo={IMMO}
          setImmo={() => {}}
          livretsTotal={0}
          bourseTotal={0}
          profile={{ monthly_income: 6000 }}
          setImmoTravaux={() => {}}
        />
      </ToastProvider>
    );

  for (const possible of [true, false]) {
    it(`la maison garde les trois montants et avance avec le crédit (${possible ? "avec" : "sans"} 3D)`, () => {
      temoin.possible = possible;
      maison();
      expect(texte()).toMatch(/Coût total \(prix \+ notaire\)216 000 €/);
      expect(texte()).toMatch(/Apport injecté16 000 €/);
      expect(texte()).toMatch(/Montant à emprunter200 000 €/);
      const annees = screen.getByRole("slider", { name: /années de crédit/i });
      fireEvent.change(annees, { target: { value: "0" } });
      if (possible) expect(temoin.vues.maison.part).toBeCloseTo(16 / 216, 5);
      fireEvent.change(annees, { target: { value: annees.max } });
      if (possible) expect(temoin.vues.maison.part).toBe(1);
      expect(texte()).toMatch(/La maison est à toi à100 %/);
    });
  }
});

describe("Stratégie", () => {
  it("la boussole est un décor à côté du titre", async () => {
    await ouvrir("strategie", /stratégie/i);
    expect(screen.getByTestId("volume-boussole")).not.toHaveAttribute("role");
  });
});

describe("Abonnements", () => {
  const SUBS = [
    {
      id: "a",
      label: "Netflix",
      montant: 14,
      frequence: "mensuelle",
      prochaine_date: "2026-01-05",
      statut: "actif",
    },
    {
      id: "b",
      label: "Salle de sport",
      montant: 30,
      frequence: "mensuelle",
      prochaine_date: "2026-01-20",
      statut: "actif",
    },
  ];

  it("une planète par abonnement, et le total prélevé au jour choisi", async () => {
    await ouvrir("abonnements", /abonnements/i, { subs: SUBS });
    expect(temoin.vues.planetes.planetes.map((p) => [p.nom, p.jour])).toEqual([
      ["Netflix", 5],
      ["Salle de sport", 20],
    ]);
    const jour = screen.getByRole("slider", { name: /jour du mois/i });
    fireEvent.change(jour, { target: { value: "10" } });
    expect(texte()).toMatch(/Prélevé au 1014,00 €/);
    expect(temoin.vues.planetes.impose.jour).toBe(10);
    fireEvent.change(jour, { target: { value: "25" } });
    expect(texte()).toMatch(/Prélevé au 2544,00 €/);
    expect(texte()).toMatch(/2 abonnements payants/);
  });

  it("sans abonnement, pas de ciel vide", async () => {
    await ouvrir("abonnements", /abonnements/i, { subs: [] });
    expect(screen.queryByTestId("volume-planetes")).toBeNull();
  });
});

describe("Badges", () => {
  const badge = { id: "x", icone: "Medal", rarete: "rare", nom: "Essai" };

  it("la médaille frappée prend la matière, l'icône et la date du badge", () => {
    const { container } = render(<Medaille badge={badge} date="2026-12-05" volume />);
    expect(temoin.vues.medaille).toMatchObject({
      metal: "or",
      icone: "Medal",
      date: ["5 décembre", "2026"],
      vivante: true,
    });
    // La médaille plate reste dessous tant que l'autre n'est pas dessinée : c'est elle qui donne l'icône.
    expect(temoin.vues.medaille.svg()).toBe(container.querySelector("svg.medaille-icone"));
  });

  it("un badge fermé reste gris, sans date, et un badge secret ne trahit pas son icône", () => {
    render(<Medaille badge={badge} ouverte={false} secrete date="2026-12-05" volume />);
    expect(temoin.vues.medaille).toMatchObject({ metal: "fermee", icone: "?", date: null, vivante: false });
  });

  it("la vitrine montre le compte de chaque matière", async () => {
    await ouvrir("badges", /badges/i);
    const liste = screen.getByRole("list", { name: "Médailles par rareté" });
    const comptes = within(liste)
      .getAllByRole("listitem")
      .map((l) => Number(l.querySelector(".font-data").textContent));
    expect(Object.values(temoin.vues.vitrine.obtenues)).toEqual(comptes);
    expect(Object.keys(temoin.vues.vitrine.obtenues)).toEqual([
      "bronze",
      "argent",
      "or",
      "platine",
      "diamant",
    ]);
  });
});

describe("montant gravé dans l'image", () => {
  it("se floute dès l'appui sur l'œil, sans attendre que l'objet soit redessiné", () => {
    const lire = (motif) => Object.entries(motif);
    // Plus aucune scène 3D ne grave de montant : seul un objet rendu le fait, en vrai texte.
    const scenes = lire(import.meta.glob("./scenes/*.js", { query: "?raw", import: "default", eager: true }));
    expect(scenes.length).toBeGreaterThan(0);
    for (const [, code] of scenes) expect(code).not.toMatch(/texteGrave\(/);
    // Le texte gravé porte la marque, la feuille de style le floute dès que <body> passe en mode discret.
    const [[, rendu]] = lire(import.meta.glob("./Rendu.jsx", { query: "?raw", import: "default", eager: true }));
    expect(rendu.match(/texteGrave\(/g)).toHaveLength(1);
    expect(rendu).toMatch(/<g className=\{`rendu-gravure \$\{discret \? "" : "rendu-montant"\}`\}>/);
    const style = readFileSync("src/components/volume/Volume.css", "utf8");
    expect(style).toMatch(/\.ghost-mode \.rendu-montant \{\s+filter: blur\(/);
  });
});

describe("poids du premier écran", () => {
  it("aucun fichier hors de components/volume n'importe three, le moteur ou une scène", () => {
    const fichiers = import.meta.glob("../../**/*.{js,jsx}", {
      query: "?raw",
      import: "default",
      eager: true,
    });
    const interdit = /(?:from|import)\s*\(?\s*["'](?:three|[^"']*volume\/(?:moteur|formes|scenes)[^"']*)["']/;
    const fautifs = Object.entries(fichiers)
      .filter(
        ([chemin, code]) => !chemin.startsWith("./") && !chemin.includes("/volume/") && interdit.test(code)
      )
      .map(([chemin]) => chemin);
    expect(Object.keys(fichiers).length).toBeGreaterThan(100);
    expect(fautifs).toEqual([]);
    // Dans le dossier, seul le moteur et les scènes en dépendent, jamais ce que les écrans importent.
    for (const nom of ["./Volume.jsx", "./support.js", "./catalogue.js"]) {
      expect(fichiers[nom]).not.toMatch(/^import[^(]*["'](?:three|\.\/(?:moteur|formes|scenes))/m);
    }
  });
});
