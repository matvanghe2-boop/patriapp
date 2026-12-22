/**
 * Le navigateur sait-il dessiner en 3D avec sa carte graphique ?
 *
 * Sans carte (accélération coupée, vieil appareil), le rendu serait fait par
 * le processeur et ferait ramer la page : mieux vaut alors le visuel à plat
 * que chaque écran garde en secours. La réponse ne change pas en cours de
 * route : elle est demandée une fois.
 */
let reponse = null;

export function volumePossible() {
  reponse ??= essayer();
  return reponse;
}

function essayer() {
  if (typeof document === "undefined") return false;
  try {
    const options = { failIfMajorPerformanceCaveat: true };
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2", options) || c.getContext("webgl", options);
    if (!gl) return false;
    // Les contextes sont comptés : celui de l'essai est rendu aussitôt.
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}
