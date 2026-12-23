import { describe, it, expect, vi, afterEach } from "vitest";

vi.mock("../components/Dashboard", () => ({ default: () => null }));

import { CHARGEURS, prechargerOngletCourant } from "./onglets";

describe("premier écran", () => {
  afterEach(() => {
    window.location.hash = "";
  });

  // « constructor » et « toString » existent sur tout objet : l'ouverture s'arrêtait là.
  it.each(["inconnu", "constructor", "toString"])("une adresse qui n'est pas un onglet (#/%s) charge le Dashboard", async (adresse) => {
    CHARGEURS.dashboard.module = null;
    window.location.hash = `#/${adresse}`;
    await prechargerOngletCourant();
    expect(CHARGEURS.dashboard.module).not.toBeNull();
  });
});
