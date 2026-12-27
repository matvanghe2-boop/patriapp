/**
 * Le geste d'abord, le calcul ensuite.
 *
 * Un onglet s'allume et un curseur suit le doigt sans attendre l'écran qui en
 * dépend. Ici, cet écran est volontairement très lent : il ne finit que
 * lorsqu'on le lui permet.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { useState, use } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import OngletsGlissants from "./OngletsGlissants";
import { SaisieNombre, SliderField, useValeurPosee } from "./ui";

let portes;
/** Un écran qui n'est prêt pour `valeur` qu'une fois sa porte ouverte. */
function EcranLent({ valeur, nom = "écran" }) {
  if (!portes.has(valeur)) {
    let ouvrir;
    const attente = new Promise((r) => (ouvrir = r));
    portes.set(valeur, { attente, ouvrir });
  }
  const { attente } = portes.get(valeur);
  if (attente) use(attente);
  return <p>{`${nom} ${valeur}`}</p>;
}
const finir = (valeur) => act(async () => portes.get(valeur).ouvrir());

beforeEach(() => (portes = new Map()));
afterEach(cleanup);

describe("sous-onglets", () => {
  const ONGLETS = [{ id: "a", libelle: "Un" }, { id: "b", libelle: "Deux" }, { id: "c", libelle: "Trois" }];
  function Page() {
    const [actif, setActif] = useState("a");
    return (
      <>
        <OngletsGlissants onglets={ONGLETS} actif={actif} onChange={setActif} />
        <EcranLent valeur={actif} />
      </>
    );
  }
  const allume = () => screen.getByRole("tab", { selected: true }).textContent;
  const monter = async () => {
    await act(async () => render(<Page />));
    await finir("a");
  };

  it("s'allume dès l'appui, l'ancien contenu restant là jusqu'au nouveau", async () => {
    await monter();
    await act(async () => fireEvent.click(screen.getByText("Deux")));
    expect(allume()).toBe("Deux");
    expect(screen.getByText("écran a")).toBeVisible();
    await finir("b");
    expect(screen.getByText("écran b")).toBeVisible();
    expect(allume()).toBe("Deux");
  });

  it("deux appuis de suite : le dernier l'emporte", async () => {
    await monter();
    await act(async () => fireEvent.click(screen.getByText("Deux")));
    await act(async () => fireEvent.click(screen.getByText("Trois")));
    expect(allume()).toBe("Trois");
    await finir("b");
    expect(allume()).toBe("Trois");
    await finir("c");
    expect(screen.getByText("écran c")).toBeVisible();
    expect(allume()).toBe("Trois");
  });

  it("si la page refuse le changement, l'onglet allumé redevient le vrai", async () => {
    render(<OngletsGlissants onglets={ONGLETS} actif="a" onChange={() => {}} />);
    await act(async () => fireEvent.click(screen.getByText("Deux")));
    expect(allume()).toBe("Un");
  });

  it("aux flèches aussi", async () => {
    await monter();
    await act(async () => fireEvent.keyDown(screen.getByText("Un"), { key: "ArrowRight" }));
    expect(allume()).toBe("Deux");
  });
});

describe("champs de nombre", () => {
  it("la frappe s'affiche sans attendre le résultat", async () => {
    function Page() {
      const [valeur, setValeur] = useState(10);
      return (
        <>
          <SaisieNombre aria-label="Apport" value={valeur} onChange={setValeur} />
          <EcranLent valeur={valeur} nom="résultat" />
        </>
      );
    }
    await act(async () => render(<Page />));
    await finir(10);
    await act(async () => fireEvent.change(screen.getByLabelText("Apport"), { target: { value: "2500" } }));
    expect(screen.getByLabelText("Apport")).toHaveValue(2500);
    expect(screen.getByText("résultat 10")).toBeVisible();
    await finir(2500);
    expect(screen.getByText("résultat 2500")).toBeVisible();
    // Vidé, il vaut zéro, comme avant.
    await act(async () => fireEvent.change(screen.getByLabelText("Apport"), { target: { value: "" } }));
    await finir(0);
    expect(screen.getByLabelText("Apport")).toHaveValue(0);
  });
});

describe("graphiques sous un curseur", () => {
  afterEach(() => vi.useRealTimers());
  it("se redessinent quand le curseur marque une pause, avec la dernière valeur", async () => {
    vi.useFakeTimers();
    function Page() {
      const [valeur, setValeur] = useState(10);
      return (
        <>
          <SliderField label="Durée" value={valeur} onChange={setValeur} min={0} max={40} step={1} />
          <p>chiffre {valeur}</p>
          <p>courbe {useValeurPosee(valeur)}</p>
        </>
      );
    }
    render(<Page />);
    const passer = (ms) => act(async () => vi.advanceTimersByTime(ms));
    for (const v of [12, 14, 16, 18]) {
      await act(async () => fireEvent.input(screen.getByRole("slider"), { target: { value: String(v) } }));
      await passer(100);
      expect(screen.getByText(`chiffre ${v}`)).toBeVisible();
      expect(screen.getByText("courbe 10")).toBeVisible();
    }
    await passer(200);
    expect(screen.getByText("courbe 18")).toBeVisible();
  });
});

describe("curseurs", () => {
  const retenues = vi.fn();
  function Page({ borne = (v) => v }) {
    const [valeur, setValeur] = useState(10);
    return (
      <>
        <SliderField label="Durée" value={valeur} onChange={(v) => { retenues(v); setValeur(borne(v)); }} min={0} max={40} step={1} unit=" ans" />
        <EcranLent valeur={valeur} nom="résultat" />
        <button onClick={() => setValeur(5)}>Remettre</button>
        <output>{valeur}</output>
      </>
    );
  }
  const curseur = () => screen.getByRole("slider");
  const glisser = (v) => act(async () => fireEvent.change(curseur(), { target: { value: String(v) } }));
  const monter = async (props) => {
    retenues.mockClear();
    await act(async () => render(<Page {...props} />));
    await finir(10);
  };
  const etiquette = (v) => screen.getByText(`${v} ans`);

  it("le curseur et son étiquette avancent sans attendre le résultat", async () => {
    await monter();
    await glisser(12);
    expect(curseur()).toHaveValue("12");
    expect(etiquette(12)).toBeVisible();
    expect(screen.getByText("résultat 10")).toBeVisible();
    await finir(12);
    expect(screen.getByText("résultat 12")).toBeVisible();
  });

  it("un résultat intermédiaire ne ramène pas le curseur en arrière", async () => {
    await monter();
    portes.set(12, { attente: Promise.resolve(), ouvrir: () => {} });
    await glisser(12);
    await glisser(20);
    expect(curseur()).toHaveValue("20");
    expect(etiquette(20)).toBeVisible();
    await finir(20);
    expect(screen.getByText("résultat 20")).toBeVisible();
    expect(retenues.mock.calls.map(([v]) => v)).toEqual([12, 20]);
  });

  it("la valeur est retenue avant qu'on touche autre chose", async () => {
    await monter();
    await glisser(12);
    expect(screen.getByRole("status")).toHaveTextContent("10");
    portes.set(12, { attente: null, ouvrir: () => {} });
    await act(async () => fireEvent.blur(curseur()));
    expect(retenues).toHaveBeenLastCalledWith(12);
  });

  it("sur iPhone, où un curseur touché ne prend pas le focus, la valeur est retenue avant le bouton suivant", async () => {
    await monter();
    await glisser(12);
    expect(screen.getByRole("status")).toHaveTextContent("10");
    portes.set(12, { attente: null, ouvrir: () => {} });
    retenues.mockClear();
    // Aucun `blur` : le doigt se pose directement sur le bouton.
    await act(async () => fireEvent.pointerDown(screen.getByText("Remettre")));
    expect(retenues).toHaveBeenLastCalledWith(12);
    // Rien à retenir de plus une fois la page à jour.
    retenues.mockClear();
    await act(async () => fireEvent.pointerDown(screen.getByText("Remettre")));
    expect(retenues).not.toHaveBeenCalled();
  });

  it("une valeur ramenée dans ses bornes, ou changée d'ailleurs, s'affiche", async () => {
    await monter({ borne: (v) => Math.min(v, 15) });
    await glisser(30);
    await finir(15);
    expect(curseur()).toHaveValue("15");
    expect(etiquette(15)).toBeVisible();
    fireEvent.click(screen.getByText("Remettre"));
    await finir(5);
    expect(curseur()).toHaveValue("5");
    expect(etiquette(5)).toBeVisible();
    // Revenir à la valeur du geste précédent est bien un nouveau geste.
    portes.delete(15);
    await glisser(30);
    expect(curseur()).toHaveValue("30");
    expect(etiquette(30)).toBeVisible();
  });
});
