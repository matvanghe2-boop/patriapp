import * as T from "three";
import { POSITION_ZONES, vueDuGlobe } from "../../../lib/volume";
import { MASQUE_TERRES } from "../masqueTerres";
import {
  PI,
  TOUR,
  borner,
  couleur,
  disque,
  fondre,
  hasard,
  lisser,
  matiere,
  melanger,
  mesh,
  tige,
  toile,
  tourner,
  vec,
} from "../formes";

/** Bourse — la montagne de la performance et le globe de l'exposition. */

// ─── Montagne ────────────────────────────────────────────────────────────────

const LONGUEUR = 8.6;
const PROFONDEUR = 3.5;
const NX = 230;
const NZ = 62;

/** Paroi verticale entre deux courbes `bas(u)` et `haut(u)`, au plan `z`. */
function bande(bas, haut, m, z = PROFONDEUR / 2) {
  const p = [];
  const q = [];
  const uv = [];
  for (let i = 0; i <= NX; i++) {
    const u = i / NX;
    const x = (u - 0.5) * LONGUEUR;
    p.push(x, bas(u), z, x, haut(u), z);
    uv.push(x * 0.35, bas(u) * 0.35, x * 0.35, haut(u) * 0.35);
    const a = i * 2;
    if (i < NX) q.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(q);
  g.computeVertexNormals();
  return mesh(g, m);
}

function strates() {
  return toile(
    512,
    512,
    (x, w, h) => {
      const r = hasard(8);
      x.fillStyle = "#5b4bb0";
      x.fillRect(0, 0, w, h);
      for (let i = 0; i < 26; i++) {
        x.fillStyle = ["rgba(255,255,255,.07)", "rgba(20,10,70,.22)", "rgba(150,130,255,.14)"][i % 3];
        const y = r() * h;
        const e = 6 + r() * 26;
        x.beginPath();
        x.moveTo(0, y);
        for (let k = 0; k <= 8; k++) x.lineTo((k * w) / 8, y + Math.sin((k / 8) * TOUR + i) * 7);
        for (let k = 8; k >= 0; k--) x.lineTo((k * w) / 8, y + e + Math.sin((k / 8) * TOUR + i * 1.3) * 7);
        x.fill();
      }
    },
    { repete: true }
  );
}

function pepites() {
  return toile(
    512,
    512,
    (x, w, h) => {
      const r = hasard(6);
      x.fillStyle = "#777";
      x.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) {
        const [a, b, q] = [r() * w, r() * h, 4 + r() * 22];
        const d = x.createRadialGradient(a, b, 0, a, b, q);
        d.addColorStop(0, r() < 0.5 ? "rgba(255,255,255,.5)" : "rgba(0,0,0,.5)");
        d.addColorStop(1, "rgba(128,128,128,0)");
        x.fillStyle = d;
        x.fillRect(a - q, b - q, q * 2, q * 2);
      }
    },
    { repete: true, lineaire: true }
  );
}

/**
 * Donnees : { relief, curseur, record, reperes } — `relief` vient de
 * `serieRelief`, `curseur` est { u, texte, valeur }, `record` { texte, valeur }
 * et `reperes` les dates écrites au pied, [{ u, texte }].
 *
 * La crête suit la valeur, le haut de la roche le capital versé. Entre les
 * deux : un filon d'or quand la valeur dépasse, un voile rouge quand elle
 * manque.
 */
export const montagne = {
  options: {
    boite: [9.5, 4.75],
    boiteEtroite: [5.4, 4.4, 1.75, 1.25],
    seuil: 1.9,
    regard: [0, 1.02, 0.4],
    direction: [-0.1, 0.56, 1],
    champ: 24,
    berce: 0.09,
    sol: 0,
    ombre: 5.6,
    soleilEn: [-6, 6, 3.5],
    soleil: 2.1,
  },
  cle: (d) => d.relief,
  construire(g, v) {
    const { relief, record, reperes } = v.donnees;
    const { points, bas } = relief;
    const K = 2.35 / (relief.haut - bas);
    const lire = (champ) => (u) => {
      const a = borner(u) * (points.length - 1);
      const i = Math.floor(a);
      const suivant = points[Math.min(points.length - 1, i + 1)];
      return (melanger(points[i][champ], suivant[champ], a - i) - bas) * K + 0.25;
    };
    const crete = lire("crete");
    const verse = lire("roche");
    const xDe = (u) => (u - 0.5) * LONGUEUR;

    // Le terrain : la crête au premier plan, puis des reliefs tirés au sort.
    const r = hasard(3);
    const N = Array.from({ length: 4096 }, () => r());
    const alea = (p, q) => N[(((p * 73 + q * 179) % 4096) + 4096) % 4096];
    const bruit = (x, z) => {
      const [i, j] = [Math.floor(x), Math.floor(z)];
      const [a, b] = [lisser(x - i), lisser(z - j)];
      return melanger(
        melanger(alea(i, j), alea(i + 1, j), a),
        melanger(alea(i, j + 1), alea(i + 1, j + 1), a),
        b
      );
    };
    const aretes = (x, z) => {
      let s = 0;
      let a = 1;
      let f = 1;
      for (let k = 0; k < 4; k++) {
        s += a * (1 - Math.abs(bruit(x * f + k * 9, z * f + k * 5) * 2 - 1));
        a *= 0.5;
        f *= 2.1;
      }
      return s / 1.875;
    };
    const altitude = (u, w) => {
      const h = crete(u);
      const d = lisser(w * 1.05);
      return Math.max(
        0.12,
        h * (1 - d * 0.8) + (aretes(u * 12, w * 5.5) - 0.56) * Math.min(1, w * 8) * h * 0.62 * (1 - d * 0.55)
      );
    };
    const grille = [];
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) grille.push(altitude(i / NX, j / NZ));
    const A = (i, j) => grille[borner(j, 0, NZ) * (NX + 1) + borner(i, 0, NX)];
    const P = [];
    const teintes = [];
    const ix = [];
    const c = new T.Color();
    const [pre, herbe, roche, sombre, neige] = ["#79c267", "#3f9a6d", "#7c6fa6", "#4f4478", "#f7f8ff"].map(
      couleur
    );
    for (let j = 0; j <= NZ; j++) {
      for (let i = 0; i <= NX; i++) {
        const y = A(i, j);
        P.push(xDe(i / NX), y, PROFONDEUR / 2 - (j / NZ) * PROFONDEUR);
        const pente = Math.hypot(
          ((A(i + 1, j) - A(i - 1, j)) * NX) / LONGUEUR / 2,
          ((A(i, j + 1) - A(i, j - 1)) * NZ) / PROFONDEUR / 2
        );
        const b = bruit(i * 0.13, j * 0.2);
        c.copy(pre)
          .lerp(herbe, b)
          .lerp(roche, lisser((y + b * 0.3 - 0.95) / 0.35 + pente * 0.14))
          .lerp(sombre, borner(pente * 0.24 - 0.18))
          .lerp(neige, lisser((y + b * 0.42 - 1.85) / 0.28) * (1 - borner(pente * 0.3 - 0.42)));
        teintes.push(c.r, c.g, c.b);
        if (j < NZ && i < NX) {
          const a = j * (NX + 1) + i;
          ix.push(a, a + 1, a + NX + 1, a + 1, a + NX + 2, a + NX + 1);
        }
      }
    }
    const terrain = new T.BufferGeometry();
    terrain.setAttribute("position", new T.Float32BufferAttribute(P, 3));
    terrain.setAttribute("color", new T.Float32BufferAttribute(teintes, 3));
    terrain.setIndex(ix);
    terrain.computeVertexNormals();
    g.add(
      mesh(
        terrain,
        new T.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.92,
          envMapIntensity: 0.55,
          flatShading: true,
        })
      )
    );

    // La coupe : la roche est l'argent versé, le filon ce qu'il a gagné.
    const roc = (u) => Math.min(verse(u), crete(u));
    g.add(bande(() => 0, roc, matiere.mat("#ffffff", { map: strates(), roughness: 0.85 })));
    const or = matiere.or({
      roughness: 0.34,
      color: couleur("#ffb938"),
      emissive: couleur("#ff9d1c"),
      emissiveIntensity: 0.1,
      bumpMap: pepites(),
      bumpScale: 0.05,
    });
    g.add(bande(roc, crete, or));
    if (points.some((p) => p.crete < p.roche)) {
      const manque = bande(
        crete,
        (u) => Math.max(verse(u), crete(u)),
        new T.MeshBasicMaterial({
          color: couleur("#fb7185"),
          transparent: true,
          opacity: 0.4,
          side: T.DoubleSide,
          depthWrite: false,
        }),
        PROFONDEUR / 2 - 0.005
      );
      manque.castShadow = manque.receiveShadow = false;
      g.add(manque);
    }
    for (const s of [0, 1]) {
      const p = [];
      const q = [];
      for (let j = 0; j <= NZ; j++) {
        const z = PROFONDEUR / 2 - (j / NZ) * PROFONDEUR;
        p.push(xDe(s), 0, z, xDe(s), A(s * NX, j), z);
        const a = j * 2;
        if (j < NZ)
          q.push(...(s ? [a, a + 2, a + 1, a + 1, a + 2, a + 3] : [a, a + 1, a + 2, a + 1, a + 3, a + 2]));
      }
      const flanc = new T.BufferGeometry();
      flanc.setAttribute("position", new T.Float32BufferAttribute(p, 3));
      flanc.setIndex(q);
      flanc.computeVertexNormals();
      g.add(mesh(flanc, matiere.mat("#4a3d94")));
    }

    // Sapins, là où la pente est douce.
    const sapin = fondre([
      [new T.ConeGeometry(0.075, 0.15, 7), 0, 0.13, 0],
      [new T.ConeGeometry(0.055, 0.13, 7), 0, 0.21, 0],
    ]);
    const sapins = new T.InstancedMesh(sapin, matiere.mat("#1f7a52"), 170);
    const d = new T.Object3D();
    let plantes = 0;
    for (let e = 0; e < 4000 && plantes < 170; e++) {
      const u = r();
      const w = 0.12 + r() * 0.85;
      const y = altitude(u, w);
      if (
        y > 0.98 ||
        bruit(u * 30, w * 9) < 0.42 ||
        Math.abs(altitude(u + 0.01, w) - altitude(u - 0.01, w)) > 0.17
      )
        continue;
      d.position.set(xDe(u), y - 0.03, PROFONDEUR / 2 - w * PROFONDEUR);
      d.scale.setScalar(0.7 + r() * 0.8);
      d.updateMatrix();
      sapins.setMatrixAt(plantes++, d.matrix);
    }
    sapins.count = plantes;
    sapins.castShadow = true;
    g.add(sapins);

    // Drapeau du record.
    const uR = relief.record.u;
    const [xR, yR] = [xDe(uR), crete(uR)];
    const zR = PROFONDEUR / 2 - 0.06;
    g.add(tige(vec(xR, yR - 0.05, zR), vec(xR, yR + 0.62, zR), 0.016, matiere.acier()));
    // Au bord droit, il flotte vers la gauche pour rester dans le cadre.
    const sens = uR > 0.93 ? -1 : 1;
    const tissu = new T.PlaneGeometry(0.44, 0.26, 14, 4);
    tissu.translate(0.22 * sens, 0, 0);
    g.add(mesh(tissu, matiere.mat("#fb3b64", { side: T.DoubleSide, roughness: 0.6 }), xR, yR + 0.47, zR));
    const plat = tissu.attributes.position.array.slice();
    const repereRecord = new T.Object3D();
    repereRecord.position.set(xR, yR + 0.66, PROFONDEUR / 2);
    g.add(repereRecord);
    v.etiquette(repereRecord, "volume-etiquette-pleine").ecrire(record.texte, record.valeur);

    // Repère mobile et dates.
    const repere = new T.Group();
    g.add(repere);
    repere.add(
      mesh(
        new T.SphereGeometry(0.075, 24, 16),
        matiere.email("#ffffff", { emissive: couleur("#ffffff"), emissiveIntensity: 0.5 })
      )
    );
    const dessus = new T.Object3D();
    dessus.position.y = 0.13;
    repere.add(dessus);
    const bulle = v.etiquette(dessus, "volume-etiquette-pleine");
    bulle.visible = () => Math.abs(v.donnees.curseur.u - uR) > (v.etroit ? 0.12 : 0.06);
    for (const { u, texte } of reperes) {
      const o = new T.Object3D();
      o.position.set(xDe(u), -0.06, PROFONDEUR / 2);
      g.add(o);
      const l = v.etiquette(o, "volume-etiquette-axe");
      l.dessous = true;
      l.ecrire(texte);
    }

    const nuages = [
      [-2.9, 2.2, -0.9, 0.9],
      [1.1, 2.42, -1.2, 1.1],
      [3.4, 1.75, -1.3, 0.7],
    ].map(([x, y, z, e], i) => {
      const forme = fondre([
        [new T.SphereGeometry(0.2, 16, 12), 0, 0, 0],
        [new T.SphereGeometry(0.27, 16, 12), 0.24, 0.05, 0],
        [new T.SphereGeometry(0.2, 16, 12), 0.5, 0, 0.03],
        [new T.SphereGeometry(0.15, 16, 12), 0.7, -0.03, 0],
      ]);
      const o = mesh(
        forme,
        new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.85 }),
        x,
        y,
        z
      );
      o.scale.set(e, e * 0.72, e);
      g.add(o);
      return { o, x, i };
    });

    let glisse = null;
    return (t, dt, k) => {
      const { curseur } = v.donnees;
      const x = xDe(curseur.u);
      repere.position.set(x, crete(curseur.u), PROFONDEUR / 2 + 0.03);
      bulle.ecrire(curseur.texte, curseur.valeur);
      // Sur téléphone, on ne voit qu'une partie de la chaîne : elle suit le repère.
      const but = v.etroit ? 1.75 - borner(x, -1.75, 1.75) : 0;
      glisse = glisse == null ? but : melanger(glisse, but, k);
      g.position.x = glisse;
      const p = tissu.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const a = Math.abs(plat[i * 3]);
        p.setZ(i, (Math.sin(a * 11 - t * 6) * 0.05 * a) / 0.44);
        p.setY(i, plat[i * 3 + 1] + (Math.sin(a * 7 - t * 5) * 0.018 * a) / 0.44);
      }
      p.needsUpdate = true;
      tissu.computeVertexNormals();
      for (const n of nuages) n.o.position.x = n.x + Math.sin(t * 0.12 + n.i * 2) * 0.5;
    };
  },
};

// ─── Globe ───────────────────────────────────────────────────────────────────

const RAYON = 1.62;

function surLeGlobe(latitude, longitude, r) {
  const [f, l] = [(latitude * PI) / 180, (longitude * PI) / 180];
  return vec(Math.cos(f) * Math.cos(l) * r, Math.sin(f) * r, -Math.cos(f) * Math.sin(l) * r);
}

/** Le globe se cale un peu à côté de la zone : sa colonne se voit mieux de profil. */
const decale = (longitude) => vueDuGlobe(longitude + (longitude < -30 ? 45 : -30));

/** Donnees : { zones: [{ nom, part, texte, couleur }], choisie }. */
export const globe = {
  options: {
    boite: [4.4, 4.6],
    regard: [0, -0.06, 0],
    direction: [0, 0.26, 1],
    champ: 26,
    libre: true,
    sol: -2.08,
    ombre: 2.8,
    soleil: 1.7,
  },
  cle: (d) => d.zones,
  construire(g, v) {
    const sphere = new T.SphereGeometry(RAYON, 72, 48);
    g.add(mesh(sphere, matiere.email("#4c35b0", { roughness: 0.45, envMapIntensity: 0.3 })));
    const terres = Uint8Array.from(atob(MASQUE_TERRES), (c) => c.charCodeAt(0));
    const points = [];
    for (let j = 0; j < 90; j++) {
      const latitude = 90 - (j + 0.5) * 2;
      if (latitude < -60) continue;
      const pas = Math.max(1, Math.round(1 / Math.max(0.12, Math.cos((latitude * PI) / 180))));
      for (let i = 0; i < 180; i += pas) {
        const k = j * 180 + i;
        if (terres[k >> 3] & (1 << (k & 7)))
          points.push(surLeGlobe(latitude, -180 + (i + 0.5) * 2, RAYON + 0.012));
      }
    }
    const clou = new T.CylinderGeometry(0.021, 0.021, 0.03, 8).rotateX(PI / 2);
    const clous = new T.InstancedMesh(
      clou,
      matiere.metal("#d9ccff", { metalness: 0.5, roughness: 0.35 }),
      points.length
    );
    const d = new T.Object3D();
    points.forEach((p, i) => {
      d.position.copy(p);
      d.lookAt(p.x * 2, p.y * 2, p.z * 2);
      d.updateMatrix();
      clous.setMatrixAt(i, d.matrix);
    });
    g.add(clous);

    // Monture de laiton : un méridien et un pied, qui ne tournent pas.
    const laiton = matiere.laiton();
    const meridien = mesh(new T.TorusGeometry(RAYON + 0.16, 0.035, 14, 120, PI * 1.16), laiton);
    meridien.rotation.z = PI * 0.92;
    const pied = [
      [0, -2.08],
      [0.78, -2.08],
      [0.78, -2.02],
      [0.62, -1.96],
      [0.24, -1.92],
      [0.1, -1.86],
      [0.09, -1.78],
      [0, -1.76],
    ];
    v.fixe.add(meridien, mesh(tourner(pied), laiton));

    const { zones } = v.donnees;
    const maximum = Math.max(1, ...zones.map((z) => z.part));
    for (const z of zones) {
      const position = POSITION_ZONES[z.nom];
      if (!position) continue;
      const h = 0.1 + (z.part / maximum) * 0.85;
      const axe = surLeGlobe(position[0], position[1], 1);
      const colonne = mesh(
        disque(0.085, h, 28, 0.02),
        matiere.email(z.couleur, { emissive: couleur(z.couleur), emissiveIntensity: 0.3 })
      );
      colonne.position.copy(axe).multiplyScalar(RAYON + h / 2);
      colonne.quaternion.setFromUnitVectors(vec(0, 1, 0), axe);
      const sommet = new T.Object3D();
      sommet.position.copy(axe).multiplyScalar(RAYON + h + 0.05);
      g.add(colonne, sommet);
      const l = v.etiquette(sommet, "volume-etiquette-pleine");
      l.ecrire(z.nom, z.texte, { prive: false });
      // Écrite seulement quand la colonne choisie est du côté visible.
      l.visible = (p) => v.donnees.choisie === z.nom && p.z > -0.35;
    }

    const longitudeDe = (nom) => POSITION_ZONES[nom]?.[1] ?? 0;
    let choisie = v.donnees.choisie;
    let balade = 0;
    let libre = true; // Le globe se balance tant que personne ne l'a touché.
    v.lacet = decale(longitudeDe(choisie));
    return (t, dt) => {
      if (v.prise) libre = false;
      if (v.donnees.choisie !== choisie) {
        choisie = v.donnees.choisie;
        libre = false;
        v.but = vueDuGlobe(longitudeDe(choisie));
      }
      if (libre && !v.calme) {
        balade += dt;
        v.lacet = decale(longitudeDe(choisie)) + Math.sin(balade * 0.45) * 0.42;
      }
    };
  },
};
