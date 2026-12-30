/** Les objets rendus dans Blender : sans three.js, légers, et fidèles à leurs données. */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

const charges = vi.hoisted(() => []);
vi.mock("./catalogue", () => ({ chargerScene: (nom) => (charges.push(nom), Promise.reject(new Error("3D"))) }));

import Volume from "./Volume";
import Objectifs from "../Objectifs";
import ProchainesEcheances from "../ProchainesEcheances";
import EtatVide from "../EtatVide";
import { todayIso } from "../../lib/finance";
import { ToastProvider } from "../../lib/ToastContext";
import places from "./rendus/places.json";

const DOSSIER = "src/components/volume/rendus/";
const poids = (nom) => statSync(`${DOSSIER}${nom}.webp`).size / 1024;
const montrer = (scene, donnees, plus = {}) => render(<Volume scene={scene} donnees={donnees} {...plus} />).container;
const images = (c, motif) => [...c.querySelectorAll("img")].filter((i) => i.src.includes(motif));
const angle = (c) => Number(/rotate\((.*)rad/.exec(images(c, "balance-fleau")[0].parentElement.style.transform)[1]);

const SERIE = [
  { total: 1000, versed: 1000 },
  { total: 4000, versed: 3000 },
];
const DONNEES = {
  lingot: { montant: 25_000 },
  tirelire: { epargne: 500 },
  balance: { partBourse: 40, cible: 60 },
  coffre: { total: 22_000 },
  sablier: { serie: SERIE, annee: 1 },
  maison: { part: 0.5 },
  boussole: undefined,
};

// Animations coupées : l'objet est aussitôt dans sa pose finale.
beforeEach(() => document.documentElement.setAttribute("data-mouvement", "reduit"));
afterEach(() => {
  document.documentElement.removeAttribute("data-mouvement");
  document.body.classList.remove("ghost-mode");
});

describe("sans calcul à l'ouverture", () => {
  it("aucun des sept objets ne demande la 3D", () => {
    for (const [scene, donnees] of Object.entries(DONNEES)) {
      expect(montrer(scene, donnees).querySelectorAll("img").length).toBeGreaterThan(0);
    }
    expect(charges).toEqual([]);
    for (const nom of ["Rendu.jsx", "Decors.jsx", "Calque.jsx", "images.js", "ressort.js", "reglages.js"]) {
      expect(readFileSync(`src/components/volume/${nom}`, "utf8")).not.toMatch(
        /^import.*["'](?:three|\.\/(?:moteur|formes|scenes|catalogue).*)["']/m
      );
    }
  });

  it("aucun objet ne pèse plus de 300 Ko à son arrivée", () => {
    const plusLourde = (o) => Math.max(...Object.keys(places[o].calques).map((c) => poids(`${o}-${c}`)));
    for (const [o, { calques }] of Object.entries(places)) {
      if (o === "illustrations" || o === "maison") expect(plusLourde(o)).toBeLessThan(90);
      else expect(Object.keys(calques).reduce((s, c) => s + poids(`${o}-${c}`), 0)).toBeLessThan(300);
    }
    // Une étape de la maison et ses deux voisines.
    expect(plusLourde("maison") * 3).toBeLessThan(300);
  });

  it("chaque image annoncée existe, et aucune ne traîne", () => {
    const attendues = Object.entries(places).flatMap(([o, p]) => Object.keys(p.calques).map((c) => `${o}-${c}.webp`));
    for (const f of attendues) expect(existsSync(DOSSIER + f)).toBe(true);
    expect(readdirSync(DOSSIER).sort()).toEqual([...attendues, "logo.webp", "places.json"].sort());
  });

  it("une image absente laisse la place au visuel de secours", () => {
    const c = montrer("lingot", DONNEES.lingot, { secours: <p>secours</p> });
    fireEvent.error(images(c, "lingot-corps")[0]);
    expect(screen.getByText("secours")).toBeInTheDocument();
  });
});

describe("fidèles aux données", () => {
  it("la balance penche du côté qui dépasse la cible", () => {
    expect(angle(montrer("balance", { partBourse: 60, cible: 60 }))).toBeCloseTo(0);
    // Trop d'épargne : le plateau de gauche descend, le fléau tourne à l'envers des aiguilles.
    expect(angle(montrer("balance", { partBourse: 40, cible: 60 }))).toBeLessThan(0);
    const c = montrer("balance", { partBourse: 80, cible: 60 });
    expect(angle(c)).toBeGreaterThan(0);
    expect(c.querySelectorAll('[data-plateau="epargne"] img')).toHaveLength(1 + 2);
    expect(c.querySelectorAll('[data-plateau="bourse"] img')).toHaveLength(1 + 38);
  });

  it("le coffre compte ses lingots et s'ouvre, sauf vide ou en mode discret", () => {
    const porte = (c) => c.querySelector("[data-porte]");
    const visibles = (c) => [...porte(c).querySelectorAll("img")].filter((i) => i.style.visibility === "visible");
    const c = montrer("coffre", DONNEES.coffre);
    expect(images(c, "coffre-lingot")).toHaveLength(22);
    expect(visibles(c).map((i) => i.src)).toEqual([expect.stringContaining("coffre-ouverte")]);
    expect(porte(montrer("coffre", { total: 0 })).dataset.porte).toBe("fermee");
    document.body.classList.add("ghost-mode");
    const d = montrer("coffre", DONNEES.coffre);
    expect(visibles(d).map((i) => i.src)).toEqual([expect.stringContaining("coffre-fermee")]);
  });

  it("la porte du coffre reste fermée en mode discret pendant que son ouverture se charge, ou si une image manque", () => {
    document.documentElement.removeAttribute("data-mouvement");
    const vues = (c) =>
      [...c.querySelectorAll("[data-porte] img")]
        .filter((i) => i.style.visibility !== "hidden" && (i.style.visibility === "visible" || !i.classList.contains("rendu-attend")))
        .map((i) => /coffre-\w+/.exec(i.src)[0]);
    const arriver = (c) => {
      for (const i of c.querySelectorAll("img")) Object.defineProperty(i, "complete", { value: true });
      fireEvent.load(images(c, "coffre-mur")[0]);
      expect(images(c, "coffre-porte")).toHaveLength(16);
    };
    const ouvert = montrer("coffre", DONNEES.coffre);
    arriver(ouvert);
    expect(vues(ouvert)).toEqual(["coffre-fermee"]);
    // Une image de l'ouverture manque : la porte passe directement à sa pose finale.
    fireEvent.error(images(ouvert, "coffre-porte")[3]);
    expect(vues(ouvert)).toEqual(["coffre-ouverte"]);
    document.body.classList.add("ghost-mode");
    const discret = montrer("coffre", DONNEES.coffre);
    arriver(discret);
    expect(vues(discret)).toEqual(["coffre-fermee"]);
    fireEvent.error(images(discret, "coffre-porte")[3]);
    expect(vues(discret)).toEqual(["coffre-fermee"]);
  });

  it("la maison rend sa place au secours si l'étape visée ne se charge pas", () => {
    const { container, rerender } = render(<Volume scene="maison" donnees={{ part: 0.2 }} secours={<b>secours</b>} />);
    rerender(<Volume scene="maison" donnees={{ part: 0.9 }} secours={<b>secours</b>} />);
    const visee = Number(container.querySelector("[data-etape]").dataset.etape);
    fireEvent.error(images(container, `etape${String(visee).padStart(2, "0")}`)[0]);
    expect(container.textContent).toContain("secours");
  });

  it("le lingot porte le montant, et « PATRIUM » en mode discret", () => {
    const c = montrer("lingot", DONNEES.lingot);
    expect(c.textContent.replace(/\s/g, "")).toContain("25000");
    // Flou dès l'appui sur l'œil, avant même que le texte change.
    expect(c.querySelector(".rendu-montant")).not.toBeNull();
    expect(readFileSync("src/components/volume/Volume.css", "utf8")).toMatch(
      /\.ghost-mode \.rendu-montant \{\s+filter: blur\(/
    );
    document.body.classList.add("ghost-mode");
    const d = montrer("lingot", DONNEES.lingot);
    expect(d.textContent).toBe("PATRIUMPATRIUM");
  });

  it("la tirelire ne reçoit une pièce que s'il y a de l'épargne", () => {
    expect(images(montrer("tirelire", { epargne: 500 }), "tirelire-piece")).toHaveLength(1);
    expect(images(montrer("tirelire", { epargne: 0 }), "tirelire-piece")).toHaveLength(0);
  });

  it("le sable monte avec les années, le doré seulement s'il y a un gain", () => {
    const sable = (c, nom) => c.querySelector(`[data-sable="${nom}"]`).style.clipPath;
    const c = montrer("sablier", { serie: SERIE, annee: 0 });
    expect(sable(c, "gagne")).toBe("inset(100%)");
    const d = montrer("sablier", { serie: SERIE, annee: 1 });
    expect(sable(d, "gagne")).toMatch(/^polygon/);
    expect(sable(d, "verse")).not.toBe(sable(c, "verse"));
    // Une image différée et découpée à rien n'est jamais chargée : le sablier restait invisible.
    for (const i of c.querySelectorAll("[data-sable] img")) expect(i).toHaveAttribute("loading", "eager");
  });

  it("la maison montre l'étape payée, puis charge ses voisines", () => {
    const c = montrer("maison", { part: 0.5 });
    expect(c.querySelector("[data-etape]").dataset.etape).toBe("6");
    expect(images(c, "maison-etape")).toHaveLength(1);
    fireEvent.load(images(c, "maison-etape06")[0]);
    expect(images(c, "maison-etape")).toHaveLength(3);
    expect(montrer("maison", { part: 1 }).querySelector("[data-etape]").dataset.etape).toBe("12");
  });
});

describe("décors", () => {
  it("la prochaine échéance porte son feuillet, à la bonne date", () => {
    const d = new Date(`${todayIso()}T12:00:00`);
    d.setDate(d.getDate() + 5);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const objectif = { id: "o", libelle: "Apport", cible: 1e6, echeance: iso, depart: 0, creeLe: "2026-01-01" };
    const { container } = render(<ProchainesEcheances objectifs={[objectif]} patrimoineNet={10} />);
    expect(images(container, "calendrier-corps")).toHaveLength(1);
    expect(container.querySelector(".decor-jour")).toHaveTextContent(new RegExp(`^${d.getDate()}$`));
  });

  it("le drapeau se plante sur un objectif atteint, et sur lui seul", () => {
    const o = (id, cible) => ({ id, libelle: id, cible, echeance: "2040-01-01", depart: 0, creeLe: "2026-01-01" });
    const { container } = render(
      <ToastProvider>
        <Objectifs
          objectifs={[o("fait", 100), o("loin", 1e6)]}
          setObjectifs={() => {}}
          patrimoineNet={500}
          epargneMensuelle={10}
          tauxAnnuelPct={2}
        />
      </ToastProvider>
    );
    expect(images(container, "drapeau-corps")).toHaveLength(1);
  });

  it("un écran vide a son illustration, et retrouve son pictogramme sans réseau", () => {
    const { container } = render(<EtatVide picto="dividendes">Rien</EtatVide>);
    const [image] = images(container, "illustrations-pieces");
    fireEvent.error(image);
    expect(container.querySelector(".etat-vide-picto svg")).not.toBeNull();
  });

  it("la page de connexion montre le logo", () => {
    expect(readFileSync("src/components/Login.jsx", "utf8").match(/<Logo /g)).toHaveLength(2);
  });
});
