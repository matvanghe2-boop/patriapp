import * as T from "three";
import { etatProjection } from "../../../lib/volume";
import {
  PI,
  TOUR,
  boite,
  borner,
  couleur,
  disque,
  fondre,
  hasard,
  matiere,
  melanger,
  mesh,
  toile,
  tourner,
} from "../formes";

/** Simulation — le sablier de la projection et la maison du crédit. */

// ─── Sablier ─────────────────────────────────────────────────────────────────

const H = 1.42;
const MILIEU = 1.78;

/** Rayon du verre à la hauteur `y`, de -H (fond) à H (sommet). */
function rayon(y) {
  const a = borner(Math.abs(y) / H);
  return (
    0.055 +
    0.8 * Math.pow(Math.sin((Math.min(1, a * 1.12) * PI) / 2), 1.55) * (a > 0.9 ? 1 - (a - 0.9) * 0.9 : 1)
  );
}

/** Hauteur atteinte dans le bulbe du bas par une part de son VOLUME. */
const PAS_VOLUME = 200;
const VOLUMES = [0];
for (let i = 1; i <= PAS_VOLUME; i++) VOLUMES.push(VOLUMES[i - 1] + rayon(-H + (i / PAS_VOLUME) * H) ** 2);
function niveau(part) {
  const s = borner(part) * VOLUMES[PAS_VOLUME];
  let i = 0;
  while (i < PAS_VOLUME && VOLUMES[i] < s) i++;
  return -H + (i / PAS_VOLUME) * H;
}

/** Couche de sable entre deux hauteurs, avec un petit dôme. */
function couche(y0, y1, dome) {
  const p = [];
  for (let i = 0; i <= 26; i++) {
    const y = melanger(y0, y1, i / 26);
    p.push(new T.Vector2(rayon(y) * 0.965, y));
  }
  for (let i = 1; i <= 8; i++) {
    const k = i / 8;
    p.push(new T.Vector2(rayon(y1) * 0.965 * (1 - k), y1 + dome * Math.sin((k * PI) / 2)));
  }
  return new T.LatheGeometry(p, 56);
}

/** Donnees : { serie, annee } — `serie` est la projection, [{ total, versed }] par année. */
export const sablier = {
  options: {
    boite: [2.9, 4.05],
    regard: [0, 1.76, 0],
    direction: [0, 0.05, 1],
    champ: 22,
    berce: 0.22,
    sol: 0,
    ombre: 2.4,
  },
  construire(g, v) {
    const bois = matiere.bois();
    const laiton = matiere.laiton();
    for (const y of [0.09, MILIEU * 2 - 0.09]) {
      const socle = [
        [0, -0.09],
        [1.12, -0.09],
        [1.16, -0.04],
        [1.16, 0.04],
        [1.12, 0.09],
        [0, 0.09],
      ];
      g.add(mesh(tourner(socle, 72, 0.02), bois, 0, y, 0));
      g.add(
        mesh(
          new T.TorusGeometry(1, 0.022, 10, 72).rotateX(PI / 2),
          laiton,
          0,
          y + (y > 1 ? -0.095 : 0.095),
          0
        )
      );
    }
    const colonne = tourner(
      [
        [0, 0],
        [0.09, 0],
        [0.09, 0.05],
        [0.045, 0.1],
        [0.04, 1.15],
        [0.075, 1.25],
        [0.09, 1.6],
        [0.075, 1.95],
        [0.04, 2.05],
        [0.045, 3.1],
        [0.09, 3.15],
        [0.09, 3.2],
        [0, 3.2],
      ],
      24
    );
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TOUR + PI / 2 + 0.5;
      g.add(mesh(colonne, laiton, Math.cos(a) * 0.98, 0.18, Math.sin(a) * 0.98));
    }
    const profil = Array.from({ length: 81 }, (_, i) => {
      const y = -H + (i / 80) * 2 * H;
      return new T.Vector2(rayon(y), y);
    });
    const verre = mesh(
      new T.LatheGeometry(profil, 72),
      matiere.verre("#0a1626", { opacity: 0.06 }),
      0,
      MILIEU,
      0
    );
    verre.castShadow = false;
    verre.renderOrder = 5;
    g.add(verre);

    const grain = toile(
      256,
      256,
      (x, w, h) => {
        const r = hasard(2);
        x.fillStyle = "#fff";
        x.fillRect(0, 0, w, h);
        for (let i = 0; i < 9000; i++) {
          x.fillStyle = r() < 0.5 ? "rgba(0,0,0,.16)" : "rgba(255,255,255,.5)";
          x.fillRect(r() * w, r() * h, 1.6, 1.6);
        }
      },
      { repete: true }
    );
    grain.repeat.set(5, 3);
    const sable = (c, e) =>
      new T.MeshStandardMaterial({
        color: couleur(c),
        map: grain,
        roughness: 0.95,
        emissive: couleur(c),
        emissiveIntensity: e,
        envMapIntensity: 0.8,
      });
    const bleu = sable("#3558f0", 0.2);
    const dore = sable("#f59a12", 0.14);
    const tasVerse = mesh(new T.BufferGeometry(), bleu, 0, MILIEU, 0);
    const tasInterets = mesh(new T.BufferGeometry(), dore, 0, MILIEU, 0);
    const reserve = mesh(new T.BufferGeometry(), dore, 0, MILIEU, 0);
    const filet = mesh(new T.CylinderGeometry(0.022, 0.028, 1, 10), dore);
    const NB_GRAINS = 22;
    const grains = new T.InstancedMesh(new T.SphereGeometry(0.02, 6, 5), dore, NB_GRAINS);
    g.add(tasVerse, tasInterets, reserve, filet, grains);

    const d = new T.Object3D();
    let annee = 0;
    let dessinee = -1;
    let serie = null;
    let sommet = 0;
    const former = () => {
      dessinee = annee;
      serie = v.donnees.serie;
      const maximum = Math.max(1, ...serie.map((s) => Math.max(s.total, s.versed)));
      const { total, versed } = etatProjection(serie, annee);
      // En pertes, il reste moins que ce qui a été versé : le sable bleu seul, plus bas.
      const bas = niveau((Math.max(0, Math.min(versed, total)) / maximum) * 0.9);
      const haut = niveau((Math.max(0, total) / maximum) * 0.9);
      const dome = rayon(haut) * 0.13;
      const gagne = total > versed;
      sommet = haut + dome;
      for (const m of [tasVerse, tasInterets, reserve]) m.geometry.dispose();
      tasVerse.geometry = couche(-H + 0.02, bas, gagne ? rayon(bas) * 0.05 : dome);
      tasInterets.geometry = couche(bas, haut + 0.001, dome);
      tasInterets.visible = gagne;
      const reste = -niveau(annee / Math.max(1, (serie.length - 1) * 1.03));
      const p = [new T.Vector2(0.045, 0)];
      for (let i = 1; i <= 30; i++) p.push(new T.Vector2(rayon((reste * i) / 30) * 0.965, (reste * i) / 30));
      p.push(new T.Vector2(0, reste - rayon(reste) * 0.18));
      reserve.geometry = new T.LatheGeometry(p, 56);
      reserve.visible = reste > 0.12;
    };
    return (t, dt) => {
      const but = borner(v.donnees.annee, 0, v.donnees.serie.length - 1);
      annee = v.calme ? but : melanger(annee, but, Math.min(1, dt * 3.2));
      if (Math.abs(annee - dessinee) > 0.012 || serie !== v.donnees.serie) former();
      const y0 = MILIEU + sommet;
      filet.scale.y = Math.max(0.01, MILIEU - y0 + 0.05);
      filet.position.y = (MILIEU + y0) / 2;
      for (let i = 0; i < NB_GRAINS; i++) {
        const u = v.calme ? i / NB_GRAINS : (t * 1.3 + i / NB_GRAINS) % 1;
        d.position.set(
          Math.cos(i * 2.4) * 0.13 * u * u,
          y0 + 0.09 * Math.sin(u * PI) * (1 - u),
          Math.sin(i * 2.4) * 0.13 * u * u
        );
        d.updateMatrix();
        grains.setMatrixAt(i, d.matrix);
      }
      grains.instanceMatrix.needsUpdate = true;
    };
  },
};

// ─── Maison ──────────────────────────────────────────────────────────────────

const LARGE = 3;
const FOND = 2.1;
const RANG = 0.135;
const RANGS = 7;
const ETAGE = RANGS * RANG;
const MUR = 0.13;
const TOIT = 0.95;

/** Ouvertures : [mur, centre, largeur, étage, du rang, au rang]. Une porte part du sol. */
const OUVERTURES = [
  ["f", -0.05, 0.5, 0, 0, 5],
  ["f", -1, 0.52, 0, 2, 5],
  ["f", 0.98, 0.62, 0, 2, 5],
  ["f", -1, 0.5, 1, 2, 5],
  ["f", 0, 0.5, 1, 2, 5],
  ["f", 1, 0.5, 1, 2, 5],
  ["g", 0, 0.62, 0, 2, 5],
  ["g", 0, 0.62, 1, 2, 5],
  ["d", 0, 0.62, 0, 2, 5],
  ["d", 0, 0.62, 1, 2, 5],
  ["b", -0.8, 0.6, 0, 2, 5],
  ["b", 0.8, 0.6, 1, 2, 5],
];
const basEtage = (e) => 0.12 + e * (ETAGE + 0.09);

/**
 * Donnees : { part }, de 0 à 1. Les morceaux de la maison se posent dans
 * l'ordre d'un chantier ; ce qui manque encore est tracé en bleu, comme un plan.
 */
export const maison = {
  options: {
    boite: [6.1, 5.35],
    regard: [0.05, 1.3, 0],
    direction: [-0.72, 0.42, 1],
    champ: 22,
    berce: 0.22,
    sol: -0.2,
    ombre: 4,
    soleilEn: [-5, 7, 3.5],
    soleil: 2,
  },
  construire(g, v) {
    const creme = matiere.mat("#f4e4cd");
    const brique = matiere.mat("#d7785a");
    const pierre = matiere.mat("#8d96ad");
    const blanc = matiere.email("#ffffff");
    const vitre = new T.MeshStandardMaterial({
      color: couleur("#ffe3a1"),
      emissive: couleur("#ffbe55"),
      emissiveIntensity: 0.75,
      roughness: 0.2,
    });
    const morceaux = [];
    const poser = (o) => {
      g.add(o);
      morceaux.push({ o, y: o.position.y, p: 0 });
    };
    g.add(
      mesh(
        tourner(
          [
            [0, -0.2],
            [2.72, -0.2],
            [2.78, -0.14],
            [2.78, -0.06],
            [2.72, 0],
            [0, 0],
          ],
          80,
          0.03
        ),
        matiere.mat("#459c55")
      )
    );
    poser(mesh(boite(LARGE + 0.16, 0.12, FOND + 0.16, 0.02, 2), pierre, 0, 0.06, 0));

    /** Un rang de briques, sur les quatre murs, qui contourne portes et fenêtres. */
    const rang = (e, k) => {
      const liste = [];
      for (const m of ["f", "b", "g", "d"]) {
        const facade = m === "f" || m === "b";
        const long = facade ? LARGE : FOND - MUR * 2;
        let segments = [[-long / 2, long / 2]];
        for (const [mur, centre, large, etage, de, a] of OUVERTURES) {
          if (mur !== m || etage !== e || k < de || k >= a) continue;
          const [x0, x1] = [centre - large / 2, centre + large / 2];
          segments = segments.flatMap(([p, q]) =>
            x1 <= p || x0 >= q
              ? [[p, q]]
              : [
                  [p, x0],
                  [x1, q],
                ].filter((s) => s[1] - s[0] > 0.02)
          );
        }
        for (const [p, q] of segments) {
          const n = Math.max(1, Math.round((q - p) / 0.36));
          const l = (q - p) / n;
          for (let i = 0; i < n; i++) {
            const c = p + (i + 0.5) * l;
            const b = boite(l - 0.008, RANG - 0.008, MUR, 0.012, 1);
            if (facade) liste.push([b, c, 0, ((m === "f" ? 1 : -1) * (FOND - MUR)) / 2]);
            else liste.push([b, ((m === "g" ? -1 : 1) * (LARGE - MUR)) / 2, 0, c, PI / 2]);
          }
        }
      }
      return mesh(fondre(liste), e ? creme : brique, 0, basEtage(e) + (k + 0.5) * RANG, 0);
    };
    const menuiseries = (e) => {
      const groupe = new T.Group();
      for (const [m, c, w, etage, a, b] of OUVERTURES) {
        if (etage !== e) continue;
        const y = basEtage(e) + ((a + b) / 2) * RANG;
        const h = (b - a) * RANG;
        const q = new T.Group();
        if (a === 0) {
          q.add(mesh(boite(w - 0.02, h - 0.02, 0.05, 0.01, 1), matiere.email("#0f9d7a")));
          q.add(mesh(new T.SphereGeometry(0.028, 12, 10), matiere.or(), 0.15, -0.02, 0.05));
        } else {
          q.add(
            mesh(boite(w - 0.02, h - 0.02, 0.05, 0.01, 1), vitre),
            mesh(boite(0.028, h, 0.075, 0.008, 1), blanc),
            mesh(boite(w, 0.028, 0.075, 0.008, 1), blanc),
            mesh(boite(w + 0.1, 0.05, 0.2, 0.014, 1), blanc, 0, -h / 2 - 0.015, 0.05)
          );
        }
        if (m === "f") q.position.set(c, y, FOND / 2 - MUR * 0.45);
        else if (m === "b") {
          q.position.set(c, y, -FOND / 2 + MUR * 0.45);
          q.rotation.y = PI;
        } else {
          const s = m === "g" ? -1 : 1;
          q.position.set(s * (LARGE / 2 - MUR * 0.45), y, c);
          q.rotation.y = (s * PI) / 2;
        }
        groupe.add(q);
      }
      return groupe;
    };
    for (const e of [0, 1]) {
      if (e) poser(mesh(boite(LARGE + 0.1, 0.09, FOND + 0.1, 0.02, 2), pierre, 0, 0.12 + ETAGE + 0.045, 0));
      for (let k = 0; k < RANGS; k++) poser(rang(e, k));
      poser(menuiseries(e));
    }

    // Toit : pignons, puis rangs de tuiles du bas vers le faîte.
    const yt = basEtage(2);
    poser(mesh(boite(LARGE + 0.12, 0.07, FOND + 0.12, 0.02, 2), blanc, 0, yt + 0.035, 0));
    for (let k = 0; k < 4; k++) {
      const w = FOND * (1 - (k + 0.5) / 4) - 0.05;
      const pignons = [-1, 1].map((s) => [
        boite(MUR, TOIT / 4 - 0.006, Math.max(0.1, w), 0.012, 1),
        s * (LARGE / 2 - MUR / 2),
        0,
        0,
      ]);
      poser(mesh(fondre(pignons), creme, 0, yt + 0.07 + ((k + 0.5) * TOIT) / 4, 0));
    }
    const pente = Math.atan2(TOIT, FOND / 2);
    const rampant = Math.hypot(TOIT, FOND / 2) + 0.24;
    const NB_RANGS = 6;
    const tuile = matiere.email("#e0563b", { clearcoat: 0.4, roughness: 0.5 });
    for (let k = 0; k < NB_RANGS; k++) {
      const liste = [];
      for (const s of [1, -1]) {
        for (let i = 0; i < 11; i++) {
          const w = (LARGE + 0.44) / 11;
          const q = boite(w - 0.012, 0.05, rampant / NB_RANGS + 0.05, 0.016, 1);
          q.rotateX(s * (pente - 0.07));
          const long = rampant - ((k + 0.5) * rampant) / NB_RANGS;
          liste.push([
            q,
            -LARGE / 2 - 0.22 + (i + 0.5) * w,
            yt + 0.13 + TOIT - long * Math.sin(pente),
            s * long * Math.cos(pente),
          ]);
        }
      }
      poser(mesh(fondre(liste), tuile));
    }
    poser(mesh(boite(LARGE + 0.46, 0.075, 0.16, 0.03, 2), tuile, 0, yt + 0.17 + TOIT, 0));
    const cheminee = new T.Group();
    cheminee.add(
      mesh(boite(0.3, 0.72, 0.3, 0.02, 2), brique, 0.92, yt + 0.98, -0.34),
      mesh(boite(0.38, 0.07, 0.38, 0.02, 2), pierre, 0.92, yt + 1.36, -0.34)
    );
    poser(cheminee);

    // Le jardin vient en dernier.
    const jardin = new T.Group();
    for (let i = 0; i < 4; i++)
      jardin.add(
        mesh(disque(0.2, 0.05, 24, 0.015), pierre, -0.05 + Math.sin(i * 2) * 0.05, 0.02, 1.42 + i * 0.32)
      );
    const feuillage = matiere.mat("#2f9e63");
    const arbre = (x, z, s) => {
      jardin.add(
        mesh(new T.CylinderGeometry(0.05 * s, 0.075 * s, 0.6 * s, 12), matiere.bois(), x, 0.3 * s, z)
      );
      for (const [dx, dy, dz, r] of [
        [0, 0.85, 0, 0.36],
        [0.2, 0.68, 0.1, 0.26],
        [-0.2, 0.7, -0.05, 0.27],
        [0.02, 1.12, 0.02, 0.24],
      ]) {
        jardin.add(mesh(new T.IcosahedronGeometry(r * s, 2), feuillage, x + dx * s, dy * s, z + dz * s));
      }
    };
    arbre(-2.05, 0.75, 1.05);
    arbre(2.02, -0.5, 0.8);
    for (let i = 0; i < 9; i++) {
      jardin.add(
        mesh(
          new T.IcosahedronGeometry(0.15, 1),
          matiere.mat(i % 3 ? "#39ad6d" : "#f9a8d4"),
          1 + i * 0.13,
          0.1,
          1.42 - i * 0.05
        )
      );
    }
    poser(jardin);

    // Le plan bleu de ce qui reste à payer.
    const trait = new T.LineBasicMaterial({ color: couleur("#67e8f9"), transparent: true, opacity: 0.6 });
    const tracer = (forme, x = 0, y = 0, z = 0) => {
      const l = new T.LineSegments(new T.EdgesGeometry(forme, 20), trait);
      l.position.set(x, y, z);
      g.add(l);
      forme.dispose();
    };
    for (const e of [0, 1])
      tracer(new T.BoxGeometry(LARGE + 0.02, ETAGE, FOND + 0.02), 0, basEtage(e) + ETAGE / 2, 0);
    const pignon = new T.Shape();
    pignon.moveTo(-FOND / 2 - 0.18, -0.12);
    pignon.lineTo(0, TOIT + 0.1);
    pignon.lineTo(FOND / 2 + 0.18, -0.12);
    const volumeToit = new T.ExtrudeGeometry(pignon, { depth: LARGE + 0.44, bevelEnabled: false });
    volumeToit.translate(0, 0, -(LARGE + 0.44) / 2);
    volumeToit.rotateY(PI / 2);
    tracer(volumeToit, 0, yt + 0.07, 0);
    tracer(new T.BoxGeometry(0.3, 0.75, 0.3), 0.92, yt + 0.98, -0.34);
    for (const [m, c, w, e, a, b] of OUVERTURES) {
      const y = basEtage(e) + ((a + b) / 2) * RANG;
      const h = (b - a) * RANG;
      if (m === "f" || m === "b")
        tracer(new T.BoxGeometry(w, h, 0.02), c, y, (m === "f" ? 1 : -1) * (FOND / 2 + 0.01));
      else tracer(new T.BoxGeometry(0.02, h, w), (m === "g" ? -1 : 1) * (LARGE / 2 + 0.01), y, c);
    }

    let vus = 0;
    return (t, dt) => {
      const { part } = v.donnees;
      const but =
        part >= 1 ? morceaux.length : Math.min(morceaux.length - 1, Math.round(part * morceaux.length));
      vus = v.calme ? but : vus + borner(but - vus, -dt * 22, dt * 14);
      morceaux.forEach((m, i) => {
        const pose = i < vus;
        if (v.calme) m.p = pose ? 1 : 0;
        else m.p = borner(m.p + (pose ? dt * 3.4 : -dt * 5));
        m.o.visible = m.p > 0.01;
        const e = 1 - Math.pow(1 - m.p, 3);
        m.o.position.y = m.y + (1 - e) * 1.1;
        m.o.scale.setScalar(0.6 + 0.4 * e);
      });
      trait.opacity = part >= 1 ? 0 : 0.5 + (v.calme ? 0 : Math.sin(t * 2) * 0.12);
    };
  },
};
