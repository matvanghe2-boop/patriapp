/**
 * Compiler les matières d'une scène SANS figer la page.
 *
 * three.js r128 compile chaque programme au premier rendu, puis demande
 * aussitôt à la carte graphique la liste de ses réglages (« uniforms ») : cette
 * question attend la fin de la compilation, et toute l'application avec elle.
 * Ouvrir Simulation figeait ainsi l'écran trois secondes sur un bon ordinateur.
 *
 * Ici, les compilations sont LANCÉES ensemble sans rien demander, la carte
 * travaille de son côté, et la liste n'est lue qu'une fois chaque programme
 * prêt (extension `KHR_parallel_shader_compile`). Sans cette extension,
 * `compiler` répond tout de suite « prêt » et three compile comme avant.
 *
 * Dépend de l'intérieur de three 0.128.0, figé exprès (voir CONTEXTE.md) :
 * à relire à tout changement de version.
 */

/** Programmes gardés en vie : revenir sur un onglet ne recompile rien. */
const gardes = new WeakSet();

const matieres = function* (scene) {
  const liste = [];
  scene.traverse((o) => liste.push(...[o.material].flat()));
  for (const m of liste) if (m) yield m;
};

/**
 * Lance la compilation de tout ce que montre `scene`.
 *
 * @returns {() => boolean} À appeler à chaque image : `true` quand la scène
 *          peut être dessinée. Lève une erreur si un programme est refusé.
 */
export function compiler(rendu, scene, camera) {
  const gl = rendu.getContext();
  const parallele = gl.getExtension("KHR_parallel_shader_compile");
  if (!parallele) return () => true;

  const dejaLa = new Set(rendu.info.programs);
  const lire = gl.getProgramParameter;
  // Le temps de lancer, un programme neuf se dit sans réglages : three ne
  // l'attend pas. Sa vraie liste est lue plus bas.
  gl.getProgramParameter = (programme, quoi) => (quoi === gl.ACTIVE_UNIFORMS ? 0 : lire.call(gl, programme, quoi));
  try {
    rendu.compile(scene, camera);
  } finally {
    delete gl.getProgramParameter;
  }

  let neufs = rendu.info.programs.filter((p) => !dejaLa.has(p));
  for (const p of neufs) {
    if (gardes.has(p)) continue;
    gardes.add(p);
    p.usedTimes++;
  }
  // Un programme lancé par une AUTRE scène peut encore être en route.
  neufs = rendu.info.programs.filter((p) => !p.lu);
  let fini = false;

  return () => {
    if (fini) return true;
    neufs = neufs.filter((p) => p.program && !p.lu);
    if (!neufs.every((p) => gl.getProgramParameter(p.program, parallele.COMPLETION_STATUS_KHR))) return false;
    for (const p of neufs) {
      if (!gl.isContextLost() && !gl.getProgramParameter(p.program, gl.LINK_STATUS)) {
        throw new Error(`Matière refusée par la carte graphique (${p.name}) : ${gl.getProgramInfoLog(p.program)}`);
      }
      const reglages = p.getUniforms();
      if (reglages.seq.length === 0) Object.assign(reglages, new reglages.constructor(gl, p.program));
      p.lu = true;
    }
    for (const m of matieres(scene)) {
      const etat = rendu.properties.get(m);
      if (!etat.currentProgram) continue;
      const reglages = etat.currentProgram.getUniforms();
      etat.uniformsList = reglages.constructor.seqWithValue(reglages.seq, etat.uniforms);
    }
    fini = true;
    return true;
  };
}
