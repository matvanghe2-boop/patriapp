import * as T from "three";

/**
 * L'atelier commun des objets 3D : nombres, formes, textures dessinées et
 * matières. Rien n'est téléchargé — chaque objet est construit ici, à partir de
 * boîtes arrondies, de profils tournés et de dessins faits au canvas.
 */

export const PI = Math.PI;
export const TOUR = PI * 2;

export const borner = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/** Entrée et sortie en douceur, de 0 à 1. */
export const lisser = (x) => {
  const k = borner(x);
  return k * k * (3 - 2 * k);
};
export const melanger = (a, b, k) => a + (b - a) * k;
export const vec = (x, y, z = 0) => new T.Vector3(x, y, z);
export const couleur = (hex) => new T.Color(hex).convertSRGBToLinear();

/** Hasard reproductible : un objet se dessine toujours de la même façon. */
export const hasard = (graine) => () => {
  graine = (graine + 0x6d2b79f5) | 0;
  let t = Math.imul(graine ^ (graine >>> 15), 1 | graine);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// ─── Mémoire ─────────────────────────────────────────────────────────────────

/** Formes et textures gardées d'un objet à l'autre : jamais libérées avec une vue. */
const PARTAGES = new WeakSet();
export const partager = (ressource) => {
  PARTAGES.add(ressource);
  return ressource;
};
const liberer = (ressource) => {
  if (ressource && !PARTAGES.has(ressource)) ressource.dispose();
};

/** Vide un groupe et rend sa mémoire à la carte graphique. */
export function vider(groupe) {
  groupe.traverse((o) => {
    liberer(o.geometry);
    for (const m of [o.material].flat()) {
      if (!m || PARTAGES.has(m)) continue;
      for (const cle of ["map", "bumpMap"]) liberer(m[cle]);
      m.dispose();
    }
    if (o.isInstancedMesh) o.dispose();
  });
  groupe.clear();
}

// ─── Formes ──────────────────────────────────────────────────────────────────

export function mesh(geometrie, matiere, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(geometrie, matiere);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  return o;
}

/** Boîte aux arêtes arrondies, avec de vraies normales. */
export function boite(w, h, d, r = 0.04, s = 3) {
  r = Math.min(r, w / 2, h / 2, d / 2);
  const n = s * 2 + 1;
  const g = new T.BoxGeometry(1, 1, 1, n, n, n).toNonIndexed();
  const { position: p, normal: q } = g.attributes;
  const v = new T.Vector3();
  const m = new T.Vector3();
  const e = 0.5 / n;
  const S = Math.sign;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    m.set(v.x - S(v.x) * e, v.y - S(v.y) * e, v.z - S(v.z) * e).normalize();
    p.setXYZ(
      i,
      (w / 2 - r) * S(v.x) + m.x * r,
      (h / 2 - r) * S(v.y) + m.y * r,
      (d / 2 - r) * S(v.z) + m.z * r
    );
    q.setXYZ(i, m.x, m.y, m.z);
  }
  return g;
}

/** Pièce tournée : profil de points [rayon, hauteur], arêtes vives légèrement cassées. */
export function tourner(profil, facettes = 64, casse = 0.012) {
  const P = profil.map((a) => new T.Vector2(Math.max(0, a[0]), a[1]));
  const o = [P[0]];
  for (let i = 1; i < P.length - 1; i++) {
    const a = P[i - 1].clone().sub(P[i]);
    const b = P[i + 1].clone().sub(P[i]);
    const [la, lb] = [a.length(), b.length()];
    a.normalize();
    b.normalize();
    if (a.dot(b) > -0.93) {
      const k = Math.min(casse, la / 3, lb / 3);
      o.push(P[i].clone().addScaledVector(a, k), P[i].clone().addScaledVector(b, k));
    } else o.push(P[i]);
  }
  o.push(P[P.length - 1]);
  return new T.LatheGeometry(o, facettes);
}

export const disque = (r, h, facettes = 48, casse = 0.012) =>
  tourner(
    [
      [0, -h / 2],
      [r, -h / 2],
      [r, h / 2],
      [0, h / 2],
    ],
    facettes,
    casse
  );

/** Barre ronde entre deux points. */
export function tige(a, b, r, matiere, n = 12) {
  const v = b.clone().sub(a);
  const o = mesh(new T.CylinderGeometry(r, r, v.length(), n), matiere);
  o.position.copy(a).addScaledVector(v, 0.5);
  o.quaternion.setFromUnitVectors(vec(0, 1, 0), v.normalize());
  return o;
}

/** Plusieurs formes [géométrie, x, y, z, ry, rz, hauteur] fondues en une seule : un seul dessin. */
export function fondre(liste) {
  const P = [];
  const N = [];
  const v = new T.Vector3();
  const nm = new T.Matrix3();
  const etirer = new T.Vector3();
  // Une même forme revient des dizaines de fois : elle n'est dépliée qu'une fois.
  const depliees = new Map();
  for (const [g0, x = 0, y = 0, z = 0, ry = 0, rz = 0, sy = 1] of liste) {
    let g = depliees.get(g0);
    if (!g) depliees.set(g0, (g = g0.index ? g0.toNonIndexed() : g0));
    const M = new T.Matrix4().makeRotationFromEuler(new T.Euler(0, ry, rz)).scale(etirer.set(1, sy, 1)).setPosition(x, y, z);
    nm.getNormalMatrix(M);
    const { position: p, normal: n } = g.attributes;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(M);
      P.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize();
      N.push(v.x, v.y, v.z);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(P, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(N, 3));
  return g;
}

/** Lingot : une boîte arrondie dont le dessus est plus étroit que la base. */
export function formeLingot(L = 1.7, H = 0.42, W = 0.72) {
  const g = boite(L, H, W, 0.055, 4);
  const { position: p, normal: n } = g.attributes;
  const v = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    const h = p.getY(i) / H + 0.5;
    p.setX(i, p.getX(i) * (1 - 0.13 * h));
    p.setZ(i, p.getZ(i) * (1 - 0.24 * h));
    v.fromBufferAttribute(n, i);
    if (Math.abs(v.y) < 0.8) v.y += 0.2;
    v.normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

/** Pièce de monnaie : un flan et son listel. */
export const formePiece = (r = 0.3, h = 0.07, facettes = 40) =>
  tourner(
    [
      [0, -h / 2 + h * 0.14],
      [r * 0.8, -h / 2 + h * 0.14],
      [r * 0.86, -h / 2],
      [r, -h / 2],
      [r, h / 2],
      [r * 0.86, h / 2],
      [r * 0.8, h / 2 - h * 0.14],
      [0, h / 2 - h * 0.14],
    ],
    facettes,
    h * 0.12
  );

// ─── Textures dessinées ──────────────────────────────────────────────────────

export function toile(w, h, dessiner, { lineaire = false, repete = false } = {}) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  dessiner(c.getContext("2d"), w, h);
  const t = new T.CanvasTexture(c);
  if (!lineaire) t.encoding = T.sRGBEncoding;
  t.anisotropy = 8;
  if (repete) t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
}

let texBois = null;
function veinesDeBois() {
  texBois ??= partager(
    toile(
      512,
      512,
      (x, w, h) => {
        const r = hasard(4);
        x.fillStyle = "#6b3f22";
        x.fillRect(0, 0, w, h);
        for (let i = 0; i < 260; i++) {
          x.strokeStyle = `rgba(${r() < 0.5 ? "30,14,5" : "190,120,70"},${0.04 + r() * 0.13})`;
          x.lineWidth = 1 + r() * 5;
          const y = r() * h;
          x.beginPath();
          x.moveTo(0, y);
          x.bezierCurveTo(w * 0.3, y + r() * 26 - 13, w * 0.7, y + r() * 26 - 13, w, y);
          x.stroke();
        }
      },
      { repete: true }
    )
  );
  return texBois;
}

// ─── Matières ────────────────────────────────────────────────────────────────

const standard = (o) => new T.MeshStandardMaterial(o);
const physique = (o) => new T.MeshPhysicalMaterial(o);

export const matiere = {
  or: (o = {}) => standard({ color: couleur("#ffc04a"), metalness: 1, roughness: 0.24, ...o }),
  laiton: (o = {}) => standard({ color: couleur("#e0a54b"), metalness: 1, roughness: 0.3, ...o }),
  acier: (o = {}) => standard({ color: couleur("#c4cedd"), metalness: 1, roughness: 0.27, ...o }),
  metal: (c, o = {}) => standard({ color: couleur(c), metalness: 0.85, roughness: 0.3, ...o }),
  email: (c, o = {}) =>
    physique({
      color: couleur(c),
      metalness: 0,
      roughness: 0.38,
      clearcoat: 1,
      clearcoatRoughness: 0.07,
      envMapIntensity: 0.42,
      ...o,
    }),
  mat: (c, o = {}) =>
    standard({ color: couleur(c), metalness: 0, roughness: 0.72, envMapIntensity: 0.32, ...o }),
  bois: (o = {}) =>
    physique({
      map: veinesDeBois(),
      roughness: 0.5,
      clearcoat: 0.6,
      clearcoatRoughness: 0.25,
      envMapIntensity: 0.38,
      ...o,
    }),
  /** Verre : presque invisible de face, visible sur les bords et dans les reflets. */
  verre: (c = "#0a1626", o = {}) => {
    const m = physique({
      color: couleur(c),
      metalness: 0,
      roughness: 0.03,
      transparent: true,
      opacity: 0.07,
      depthWrite: false,
      side: T.DoubleSide,
      envMapIntensity: 1.5,
      ...o,
    });
    m.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        "#include <dithering_fragment>",
        `#include <dithering_fragment>
        float bord = pow(1. - abs(dot(normalize(vViewPosition), normalize(normal))), 2.6);
        float eclat = max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.8, .9, 1.), bord * .55);
        gl_FragColor.a = clamp(opacity + bord * .4 + smoothstep(.35, 1., eclat) * .5, 0., .9);`
      );
    };
    return m;
  },
};
