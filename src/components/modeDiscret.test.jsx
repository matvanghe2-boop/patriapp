/**
 * Mode discret : aucun montant personnel ne reste lisible (audit du 2026-12-22).
 *
 * Le mode ne masque que les éléments marqués `ghost-blur` : un montant écrit
 * sans cette classe reste à l'écran, et personne ne le voit avant de montrer
 * son téléphone à quelqu'un. Ce test lit chaque texte des écrans concernés et
 * signale tout montant hors d'un élément marqué.
 */
import { readFileSync } from "node:fs";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import Projet from "./Projet";
import Immobilier from "./Immobilier";
import Reequilibrage from "./Reequilibrage";
import ReparationJournal from "./ReparationJournal";
import RevenusPassifs from "./RevenusPassifs";
import OrderSimulator from "./OrderSimulator";
import { InfobulleTrajectoire } from "./TrajectoireObjectif";
import PaletteCommandes, { construireIndex } from "./PaletteCommandes";
import GlobalSearch from "./GlobalSearch";
import FriseUnifiee from "./FriseUnifiee";
import Timeline from "./Timeline";
import { CustomTooltip, SliderField } from "./ui";
import { ToastProvider, useToast } from "../lib/ToastContext";
import { DEMO_DATASET } from "../lib/PatrimoineContext";
import { eur } from "../lib/finance";

/** Un nombre suivi de « € », ou un abrégé (« 300 k€ », « 1,2 M€ »). */
const MONTANT = /\d[\d\s\u00a0\u202f.,]*(k|M|Md)?[\s\u00a0\u202f]*€/;

/** Des repères fixes, les mêmes pour tout le monde : rien à masquer. */
const REPERES = [/Reste à vivre < 700/, /exigent généralement ≥ 700/, /l'impact d'une voiture à 28/];

function montantsLisibles(racine) {
  const trouves = [];
  const parcours = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT);
  for (let n = parcours.nextNode(); n; n = parcours.nextNode()) {
    // Un montant peut être coupé en plusieurs nœuds : on lit l'élément entier.
    const texte = n.parentElement.textContent;
    if (!MONTANT.test(n.data) || n.parentElement.closest(".ghost-blur") || REPERES.some((r) => r.test(texte))) continue;
    trouves.push(texte.slice(0, 80));
  }
  return trouves;
}

const toutDeplier = () => {
  for (const b of screen.queryAllByRole("button", { expanded: false })) fireEvent.click(b);
};

const BOURSE = {
  envelope: "CTO",
  cash_pocket: 1000,
  positions: [
    { id: "a", ticker: "AI.PA", name: "Air Liquide", quantity: 20, pru: 100, current_price: 180, annual_dividend: 3, poidsCible: 20 },
    { id: "b", ticker: "MC.PA", name: "LVMH", quantity: 2, pru: 500, current_price: 600, annual_dividend: 13, poidsCible: 80 },
  ],
  operations: [
    { id: "v", type: "VENTE", date: "2026-03-02", asset: "AI.PA", quantity: 5, price: 150, fees: 0, montantNet: 750, plusValueRealisee: 50 },
    { id: "w", type: "VERSEMENT", date: "2026-03-02", amount: 750, montantNet: 750 },
  ],
};

describe("mode discret : un montant marqué est vraiment caché", () => {
  it("l'ombre du texte disparaît avec lui (étiquettes des objets 3D)", () => {
    const css = readFileSync("src/index.css", "utf8");
    const regle = css.match(/\.ghost-mode \.ghost-blur \{([^}]*)\}/)[1];
    expect(regle).toMatch(/color: transparent !important/);
    expect(regle).toMatch(/text-shadow: none !important/);
  });
});

describe("mode discret : tout montant personnel est marqué", () => {
  it("le détecteur voit un montant oublié, et pas un montant marqué", () => {
    const { container } = render(<p>Il reste {eur(1250)}. <span className="ghost-blur">{eur(99)}</span></p>);
    expect(montantsLisibles(container)).toHaveLength(1);
  });

  it("Projet", () => {
    const { container } = render(<Projet livretsTotal={20000} bourseTotal={30000} historyPast={[]} />);
    toutDeplier();
    expect(montantsLisibles(container)).toEqual([]);
  });

  it("Immobilier", () => {
    const { container } = render(
      <ToastProvider>
      <Immobilier
        immo={{ ...DEMO_DATASET.immo, inclure_livrets: true, inclure_bourse: true }}
        setImmo={() => {}}
        livretsTotal={20000}
        bourseTotal={30000}
        profile={{ revenu_net: 2500 }}
        immoTravaux={[{ id: "t", label: "Cuisine", category: "Travaux", budget: 5000, reel: 6200 }]}
        setImmoTravaux={() => {}}
      />
      </ToastProvider>
    );
    toutDeplier();
    expect(montantsLisibles(container)).toEqual([]);
  });

  it("Rééquilibrage, avec des ventes à faire", () => {
    const { container } = render(<Reequilibrage bourse={BOURSE} setBourse={() => {}} replie={false} onBasculer={() => {}} />);
    expect(screen.getByText(/Coût du plan/)).toBeInTheDocument();
    expect(montantsLisibles(container)).toEqual([]);
  });

  it("Réparation du journal", () => {
    const { container } = render(
      <ToastProvider><ReparationJournal bourse={BOURSE} setBourse={() => {}} appliquerJournal={(b) => b} /></ToastProvider>
    );
    fireEvent.click(screen.getByRole("button", { name: /Voir ce qui changerait/ }));
    expect(screen.getByText(/écriture\(s\) sélectionnée\(s\)/)).toBeInTheDocument();
    expect(montantsLisibles(container)).toEqual([]);
  });

  it("Revenus passifs", () => {
    const { container } = render(
      <RevenusPassifs bourse={BOURSE} livrets={[{ id: "l", name: "Livret A", balance: 10000, rate: 0.017 }]} profile={{ revenu_net: 2500 }} livretsTotal={10000} bourseTotal={4800} />
    );
    expect(screen.getByText(/Ton argent te rapporte/)).toBeInTheDocument();
    expect(montantsLisibles(container)).toEqual([]);
  });

  it("Simulateur d'ordre", () => {
    const { container } = render(<OrderSimulator positions={BOURSE.positions} cashPocket={1000} />);
    expect(screen.getByText("Montant récupéré")).toBeInTheDocument();
    expect(montantsLisibles(container)).toEqual([]);
  });

  it("frise des événements : quantité et prix d'un ordre compris", () => {
    const { container } = render(
      <FriseUnifiee operations={[{ id: "a", type: "ACHAT", date: "2026-01-10", asset: "AI.PA", quantity: 20, price: 100, montantNet: -2000 }]} />
    );
    expect(container.textContent).toMatch(/20 × 100 €/);
    expect(montantsLisibles(container)).toEqual([]);
  });

  it("jalons du journal de bord", () => {
    const { container } = render(<Timeline epargneMensuelle={900} patrimoineNet={30000} />);
    expect(container.textContent).toMatch(/effort d'épargne/);
    expect(montantsLisibles(container)).toEqual([]);
  });

  it("palette de commandes et recherche", () => {
    const index = construireIndex({
      livrets: [{ id: "l", name: "Livret Alpha", balance: 12345 }],
      bourse: BOURSE,
      dettes: [{ id: "d", name: "Prêt Alpha", amount: 9000 }],
      enveloppes: [{ id: "e", label: "Alpha vacances", amount: 400 }],
      subs: [{ id: "s", label: "Alpha TV", montant: 12, category: "Loisirs" }],
      compteEnrichies: [{ id: "c", libelle: "Alpha courses", date: "2026-03-01", montant: -4500 }],
    });
    // Le montant reste cherchable, même s'il n'est plus dans le détail.
    expect(index.find((i) => i.id === "livret-l").cle).toMatch(/12\s345/);

    render(<PaletteCommandes ouvert onFermer={() => {}} index={index} onNaviguer={() => {}} />);
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "alpha" } });
    expect(screen.getAllByRole("option").length).toBeGreaterThanOrEqual(5);
    expect(montantsLisibles(document.body)).toEqual([]);
    expect(document.body.textContent).toMatch(/12\s345/);
  });

  it("barre de recherche", () => {
    const index = construireIndex({ livrets: [{ id: "l", name: "Livret Alpha", balance: 12345 }] });
    render(<GlobalSearch index={index} onNavigate={() => {}} />);
    const bouton = screen.queryByRole("button", { name: /rechercher/i });
    if (bouton && !screen.queryByRole("textbox")) fireEvent.click(bouton);
    const champ = screen.queryByRole("textbox") ?? screen.getByRole("searchbox");
    fireEvent.focus(champ);
    fireEvent.change(champ, { target: { value: "alpha" } });
    expect(screen.getByText("Livret Alpha")).toBeInTheDocument();
    expect(montantsLisibles(document.body)).toEqual([]);
  });

  it("messages de confirmation : le montant est masqué, pas la phrase", () => {
    function Declencheur() {
      const { showToast } = useToast();
      return <button onClick={() => showToast({ message: "Versement : +2 000,00 € ; PRU converti : NVDA 100,00 USD." })}>Montrer</button>;
    }
    const { container } = render(<ToastProvider><Declencheur /></ToastProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Montrer" }));
    expect(montantsLisibles(container)).toEqual([]);
    expect(screen.getByText(/100,00 USD/)).toHaveClass("ghost-blur");
    expect(screen.getByRole("status")).toHaveTextContent("Versement : +2 000,00 € ; PRU converti : NVDA 100,00 USD.");
    expect(screen.getByText(/PRU converti/)).not.toHaveClass("ghost-blur");
  });

  it("infobulles des graphiques et curseurs", () => {
    const { container } = render(
      <>
        <InfobulleTrajectoire active payload={[{ payload: { date: "2026-03-01", attendu: 1000, reel: 900, ecart: -100 } }]} />
        <CustomTooltip active label="2027" payload={[{ dataKey: "a", name: "Capital", value: 50000, color: "#fff" }]} />
        <SliderField label="Revenus" value={2500} onChange={vi.fn()} min={0} max={5000} step={50} format={eur} />
        <SliderField label="Durée" value={20} onChange={vi.fn()} min={0} max={30} step={1} unit=" ans" />
      </>
    );
    expect(montantsLisibles(container)).toEqual([]);
    // Une durée n'a rien à cacher.
    expect(screen.getByText(/20 ans/)).not.toHaveClass("ghost-blur");
  });
});
