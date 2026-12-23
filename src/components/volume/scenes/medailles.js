import * as T from "three";
import { PI, TOUR, couleur, fondre, lisser, matiere, mesh, partager, toile, tourner } from "../formes";

/**
 * Badges — les médailles frappées : la vitrine, chaque carte, et la grande de
 * la fenêtre « Nouveau badge ».
 *
 * Le relief au centre est l'icône même du badge, lue dans le SVG déjà affiché
 * par la médaille plate : cinquante-deux badges, aucun dessin à refaire.
 */

/** Matière → [couleur, rugosité]. « fermee » est un badge pas encore obtenu. */
const METAUX = {
  bronze: ["#c9793f", 0.32],
  argent: ["#d3d7de", 0.24],
  or: ["#ffc04a", 0.22],
  platine: ["#ddc9f7", 0.12],
  diamant: ["#8fe3ff", 0.08],
  fermee: ["#4a5468", 0.5],
};

// ─── Pièces communes, fabriquées une fois ────────────────────────────────────

const cache = new Map();
/** Forme ou matière gardée pour toutes les médailles. */
function commun(cle, fabriquer) {
  if (!cache.has(cle)) cache.set(cle, partager(fabriquer()));
  return cache.get(cle);
}

const formeFlan = () =>
  tourner(
    [
      [0, -0.09],
      [0.8, -0.09],
      [0.84, -0.13],
      [0.97, -0.13],
      [1, -0.1],
      [1, 0.1],
      [0.97, 0.13],
      [0.84, 0.13],
      [0.8, 0.09],
      [0, 0.09],
    ],
    72,
    0.014
  );
const formePerles = () =>
  fondre(
    Array.from({ length: 44 }, (_, i) => {
      const a = (i / 44) * TOUR;
      return [new T.SphereGeometry(0.022, 8, 6), Math.cos(a) * 0.72, Math.sin(a) * 0.72, 0.095];
    })
  );
const formeDiamant = () =>
  new T.LatheGeometry(
    [
      [0, 0.07],
      [0.055, 0.07],
      [0.1, 0.025],
      [0, -0.05],
    ].map((p) => new T.Vector2(...p)),
    8
  );

function metal(nom) {
  const [c, rugosite] = METAUX[nom] || METAUX.fermee;
  const poli = nom === "platine" || nom === "diamant";
  return new T.MeshPhysicalMaterial({
    color: couleur(c),
    metalness: nom === "fermee" ? 0.6 : 1,
    roughness: rugosite,
    clearcoat: poli ? 1 : 0,
    clearcoatRoughness: 0.05,
    envMapIntensity: nom === "fermee" ? 0.6 : 1.15,
  });
}
function metalCreux(nom) {
  const m = metal(nom);
  m.color.multiplyScalar(0.4);
  m.roughness = 0.46;
  return m;
}

// ─── Relief ──────────────────────────────────────────────────────────────────

const PAS = 0.7;
/** Taille de l'icône sur la médaille, dont le champ a un rayon de 0,79. */
const ECHELLE = 1.12 / 24;

/** Tracés d'une icône lucide (24 × 24), en suites de points. */
function lireTraits(svg) {
  const traits = [];
  for (const e of svg.querySelectorAll("path, circle, rect, line, polyline, polygon, ellipse")) {
    const longueur = e.getTotalLength();
    const n = Math.max(1, Math.ceil(longueur / PAS));
    let trait = [];
    for (let i = 0; i <= n; i++) {
      const p = e.getPointAtLength((longueur * i) / n);
      const dernier = trait[trait.length - 1];
      // Un bond plus long que le pas : le tracé a levé la plume.
      if (dernier && Math.hypot(p.x - dernier[0], p.y - dernier[1]) > PAS * 1.6) {
        traits.push(trait);
        trait = [];
      }
      trait.push([p.x, p.y]);
    }
    traits.push(trait);
  }
  return traits;
}

function formeIcone(svg) {
  const r = 0.05;
  const morceaux = [];
  const bille = new T.SphereGeometry(r, 8, 6);
  // Un seul segment, haut de 1, étiré à la longueur de chacun.
  const segment = new T.CylinderGeometry(r, r, 1, 8, 1, true);
  for (const trait of lireTraits(svg)) {
    const P = trait.map(([x, y]) => [(x - 12) * ECHELLE, (12 - y) * ECHELLE]);
    P.forEach(([x, y], i) => {
      morceaux.push([bille, x, y, 0]);
      if (!i) return;
      const [x0, y0] = P[i - 1];
      const l = Math.hypot(x - x0, y - y0);
      if (l < 1e-4) return;
      morceaux.push([
        segment,
        (x + x0) / 2,
        (y + y0) / 2,
        0,
        0,
        Math.atan2(y - y0, x - x0) - PI / 2,
        l,
      ]);
    });
  }
  return morceaux.length ? fondre(morceaux) : new T.BufferGeometry();
}

/** Les cinq reliefs de la vitrine, un par matière. */
function formeEmbleme(nom) {
  const s = new T.Shape();
  const tracer = (...p) => p.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  if (nom === "argent") tracer([-0.46, -0.3], [-0.14, 0.26], [0.02, 0.02], [0.14, 0.18], [0.46, -0.3]);
  else if (nom === "or")
    tracer([-0.4, -0.28], [-0.46, 0.24], [-0.2, 0], [0, 0.36], [0.2, 0], [0.46, 0.24], [0.4, -0.28]);
  else if (nom === "platine") {
    s.moveTo(0, 0.42);
    s.quadraticCurveTo(0.2, 0.3, 0.38, 0.28);
    s.quadraticCurveTo(0.42, -0.2, 0, -0.44);
    s.quadraticCurveTo(-0.42, -0.2, -0.38, 0.28);
    s.quadraticCurveTo(-0.2, 0.3, 0, 0.42);
  } else if (nom === "diamant")
    tracer([0.1, 0.46], [-0.3, -0.06], [-0.03, -0.06], [-0.1, -0.46], [0.3, 0.08], [0.03, 0.08]);
  else {
    tracer(
      ...Array.from({ length: 10 }, (_, i) => {
        const a = PI / 2 + (i * PI) / 5;
        const r = i % 2 ? 0.2 : 0.45;
        return [Math.cos(a) * r, Math.sin(a) * r];
      })
    );
  }
  return new T.ExtrudeGeometry(s, {
    depth: 0.05,
    bevelEnabled: true,
    bevelSize: 0.03,
    bevelThickness: 0.045,
    bevelSegments: 5,
    curveSegments: 20,
  });
}

// ─── La médaille ─────────────────────────────────────────────────────────────

/** Le dos gravé : « Obtenu le », puis la date sur deux lignes. */
function gravureDate([haut, bas], cote) {
  return toile(cote, cote, (x, w) => {
    const u = w / 512;
    x.fillStyle = "#fff";
    x.fillRect(0, 0, w, w);
    x.fillStyle = "#4a3a55";
    x.textAlign = "center";
    x.font = `600 ${44 * u}px "Inter Variable", sans-serif`;
    x.fillText("OBTENU LE", w / 2, 196 * u);
    x.font = `700 ${66 * u}px "Fraunces Variable", Georgia, serif`;
    x.fillText(haut, w / 2, 278 * u, 400 * u);
    x.fillText(bas, w / 2, 350 * u);
  });
}

function frapper(nom, relief, date, coteDate = 512) {
  const G = new T.Group();
  const m = commun(`metal-${nom}`, () => metal(nom));
  const flan = mesh(commun("flan", formeFlan), m);
  flan.rotation.x = PI / 2;
  const champ = mesh(
    commun("champ", () => new T.CircleGeometry(0.79, 72)),
    commun(`creux-${nom}`, () => metalCreux(nom)),
    0,
    0,
    0.092
  );
  champ.castShadow = false;
  G.add(flan, champ, mesh(commun("perles", formePerles), m), relief(m));
  if (nom === "diamant") {
    const facette = commun(
      "facette",
      () =>
        new T.MeshPhysicalMaterial({
          color: couleur("#9be8ff"),
          metalness: 0.1,
          roughness: 0.02,
          clearcoat: 1,
          envMapIntensity: 3,
          flatShading: true,
        })
    );
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TOUR + PI / 8;
      const d = mesh(commun("diamant", formeDiamant), facette, Math.cos(a) * 0.9, Math.sin(a) * 0.9, 0.14);
      d.rotation.x = PI / 2;
      G.add(d);
    }
  }
  if (date) {
    const dos = metal(nom);
    dos.map = gravureDate(date, coteDate);
    dos.roughness = 0.35;
    const q = mesh(
      commun("champ", () => new T.CircleGeometry(0.79, 72)),
      dos,
      0,
      0,
      -0.093
    );
    q.rotation.y = PI;
    q.castShadow = false;
    G.add(q);
  }
  return G;
}

const reliefIcone = (cle, svg) => (m) => {
  const o = mesh(
    commun(`icone-${cle}`, () => formeIcone(svg())),
    m,
    0,
    0,
    0.1
  );
  o.scale.z = 1.3;
  return o;
};

const CLE = (d) => `${d.metal}|${d.icone}|${d.date?.join(" ") || ""}`;

/**
 * Une carte de badge : au repos presque tout le temps — il y en a cinquante-deux.
 * Elle fait un tour en arrivant à l'écran, au survol, et de temps en temps.
 *
 * Donnees : { metal, icone, svg, date, vivante } — `svg` rend l'élément à relever.
 */
export const medaille = {
  options: { boite: [2.3, 2.3], direction: [0, 0.08, 1], champ: 20, repos: true },
  cle: CLE,
  construire(g, v) {
    const { metal: nom, icone, svg, date } = v.donnees;
    const o = frapper(nom, reliefIcone(icone, svg), date, 192);
    g.add(o);
    const DUREE = 1.5;
    let reste = 0;
    const tour = () => {
      if (v.calme || reste > 0 || !v.donnees.vivante) return;
      reste = DUREE;
      v.animer(DUREE + 0.1);
    };
    const bientot = (delai) => {
      clearTimeout(v.minuteur);
      v.minuteur = setTimeout(() => {
        if (!v.ecran) return;
        tour();
        bientot(7000 + Math.random() * 15000);
      }, delai);
    };
    v.surSurvol = tour;
    v.surEntree = () => bientot(150 + Math.random() * 700);
    return (t, dt) => {
      reste = v.calme ? 0 : Math.max(0, reste - dt);
      o.rotation.y = -0.3 + (reste > 0 ? lisser(1 - reste / DUREE) * TOUR : 0);
    };
  },
};

/** Donnees : { obtenues: { bronze: 3, … } } — une matière sans médaille reste éteinte. */
export const vitrine = {
  options: { boite: [12.1, 2.6], direction: [0, 0.1, 1], champ: 18, ombre: 6 },
  cle: (d) =>
    Object.values(d.obtenues)
      .map((n) => (n > 0 ? 1 : 0))
      .join(""),
  construire(g, v) {
    const rang = Object.entries(v.donnees.obtenues).map(([nom, nombre], i) => {
      const relief = (m) =>
        mesh(
          commun(`embleme-${nom}`, () => formeEmbleme(nom)),
          m,
          0,
          0,
          0.09
        );
      const o = frapper(nombre > 0 ? nom : "fermee", relief);
      o.position.x = (i - 2) * 2.28;
      g.add(o);
      return { o, allumee: nombre > 0 };
    });
    return (t) => {
      rang.forEach(({ o, allumee }, k) => {
        const a = (t * 0.8 - k * 0.35) % 7;
        const tour = allumee && !v.calme && a > 0 && a < 1.4 ? lisser(a / 1.4) * TOUR : 0;
        o.rotation.y = (v.calme ? -0.25 : Math.sin(t * 0.7 + k * 0.9) * 0.38) + tour;
      });
    };
  },
};

function ruban(c1, c2) {
  const G = new T.Group();
  const tissu = toile(128, 256, (x, w, h) => {
    x.fillStyle = c1;
    x.fillRect(0, 0, w, h);
    x.fillStyle = c2;
    x.fillRect(w * 0.36, 0, w * 0.28, h);
    x.fillStyle = "rgba(255,255,255,.28)";
    x.fillRect(w * 0.08, 0, 4, h);
    x.fillRect(w * 0.9, 0, 4, h);
  });
  const m = matiere.mat("#ffffff", { map: tissu, side: T.DoubleSide });
  for (const s of [-1, 1]) {
    const o = mesh(new T.PlaneGeometry(0.5, 1.25, 1, 12), m, s * 0.33, 1.5, -0.05 - s * 0.03);
    o.rotation.z = -s * 0.42;
    G.add(o);
  }
  return G;
}

/** Donnees : { metal, icone, svg, date, dos } — `dos` retourne la médaille. */
export const grandeMedaille = {
  options: {
    boite: [2.7, 3.5],
    regard: [0, 0.5, 0],
    direction: [0, 0.06, 1],
    champ: 22,
    libre: true,
    ombre: 2.6,
  },
  cle: CLE,
  construire(g, v) {
    const { metal: nom, icone, svg, date } = v.donnees;
    const o = frapper(nom, reliefIcone(icone, svg), date);
    g.add(ruban("#a21caf", "#fbbf24"), o);
    let arrivee = 0;
    let dos = false;
    return (t, dt) => {
      if (Boolean(v.donnees.dos) !== dos) {
        dos = !dos;
        v.but = (Math.round(v.lacet / PI) + 1) * PI;
      }
      arrivee = v.calme ? 1 : Math.min(1, arrivee + dt * 1.3);
      const e = 1 - Math.pow(1 - arrivee, 3);
      o.rotation.y = (1 - e) * -TOUR * 2 + (v.calme ? 0 : Math.sin(t * 0.8) * 0.3);
      o.scale.setScalar(0.4 + 0.6 * e);
    };
  },
};
