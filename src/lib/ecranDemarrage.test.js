import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

/** L'écran de démarrage ne doit pas retenir une application prête. */
describe("départ de l'écran de démarrage", () => {
  let ecran;
  let maintenant;

  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    maintenant = 0;
    vi.spyOn(performance, "now").mockImplementation(() => maintenant);
    vi.stubGlobal("requestAnimationFrame", (f) => f());
    ecran = document.createElement("orbit-splash");
    ecran.attachShadow({ mode: "open" }).innerHTML = '<div class="panel top"></div><div class="panel bottom"></div>';
    ecran.finish = vi.fn();
    document.body.append(ecran);
  });
  afterEach(() => {
    ecran.remove();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
  const fermer = async () => (await import("./ecranDemarrage")).fermerEcranDemarrage();

  it.each([["court", 450], ["complet", 800]])("version « %s » : part à %i ms, pas avant", async (mode, duree) => {
    ecran.mode = mode;
    maintenant = 200;
    await fermer();
    vi.advanceTimersByTime(duree - 200 - 1);
    expect(ecran.finish).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(ecran.finish).toHaveBeenCalledTimes(1);
  });

  it("application prête plus tard : part aussitôt, et s'efface en un quart de seconde", async () => {
    ecran.mode = "court";
    maintenant = 3000;
    await fermer();
    vi.advanceTimersByTime(0);
    expect(ecran.finish).toHaveBeenCalledTimes(1);
    const durees = [...ecran.shadowRoot.querySelectorAll(".panel")].map((p) => p.style.transitionDuration);
    expect(durees).toEqual(["250ms", "250ms"]);
  });
});
