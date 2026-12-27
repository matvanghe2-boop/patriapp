import * as T from "three";
import { chargeBalance, inclinaisonBalance, texteGrave } from "../../../lib/volume";
import {
  PI,
  TOUR,
  borner,
  boite,
  couleur,
  disque,
  formeLingot,
  formePiece,
  lisser,
  matiere,
  melanger,
  mesh,
  tige,
  toile,
  tourner,
  vec,
} from "../formes";

/**
 * Accueil — la balance de l'allocation cible, le lingot du patrimoine brut et
 * la tirelire du taux d'épargne.
 */

// ─── Balance ─────────────────────────────────────────────────────────────────

const HAUT_FLEAU = 2.42;
const BRAS = 1.6;

/** Place des lingots sur le plateau : [x, rang, z, en travers]. */
const LINGOTS = [
  [-0.21, 0, -0.11, 0],
  [0.21, 0, -0.11, 0],
  [-0.21, 0, 0.11, 0],
  [0.21, 0, 0.11, 0],
  [-0.228, 1, 0, 1],
  [0.228, 1, 0, 1],
  [0, 1, 0, 1],
  [-0.06, 2, 0, 0],
  [0, 3, 0, 1],
];
const PILES = [
  [-0.21, 0.12],
  [0.21, 0.12],
  [0, -0.24],
  [0, 0.44],
];

/** Donnees : { partBourse, cible }, en pourcentage. */
export const balance = {
  options: {
    boite: [4.6, 3.42],
    regard: [0, 1.28, 0],
    direction: [0, 0.17, 1],
    champ: 24,
    berce: 0.1,
    sol: 0,
    ombre: 3,
  },
  construire(g, v) {
    const laiton = matiere.laiton();
    g.add(
      mesh(
        tourner([
          [0, 0],
          [1.12, 0],
          [1.12, 0.1],
          [1.02, 0.16],
          [0, 0.16],
        ]),
        matiere.bois()
      )
    );
    g.add(
      mesh(
        tourner([
          [0, 0.16],
          [0.74, 0.16],
          [0.74, 0.21],
          [0.6, 0.26],
          [0.3, 0.33],
          [0.15, 0.5],
          [0.095, 0.8],
          [0.08, 1.25],
          [0.14, 1.34],
          [0.14, 1.4],
          [0.08, 1.5],
          [0.07, 2.2],
          [0.14, 2.3],
          [0.14, 2.36],
          [0.07, 2.44],
          [0.07, 2.62],
          [0.11, 2.7],
          [0.07, 2.8],
          [0, 2.83],
        ]),
        laiton
      )
    );

    // Cadran gradué : le repère vert du milieu est la cible.
    const arc = mesh(new T.TorusGeometry(0.62, 0.018, 10, 40, PI * 0.36), laiton, 0, HAUT_FLEAU, 0.13);
    arc.rotation.z = -PI / 2 - PI * 0.18;
    g.add(arc);
    for (let i = -4; i <= 4; i++) {
      const a = -PI / 2 + i * PI * 0.04;
      const trait = mesh(
        boite(i % 4 ? 0.012 : 0.02, i % 4 ? 0.05 : 0.09, 0.012, 0.004, 1),
        i ? laiton : matiere.email("#34d399"),
        Math.cos(a) * 0.66,
        HAUT_FLEAU + Math.sin(a) * 0.66,
        0.13
      );
      trait.rotation.z = a + PI / 2;
      g.add(trait);
    }

    const fleau = new T.Group();
    fleau.position.y = HAUT_FLEAU;
    g.add(fleau);
    const s = new T.Shape();
    s.moveTo(-1.62, 0.03);
    s.quadraticCurveTo(-0.7, 0.05, 0, 0.15);
    s.quadraticCurveTo(0.7, 0.05, 1.62, 0.03);
    s.lineTo(1.62, -0.03);
    s.quadraticCurveTo(0.7, -0.04, 0, -0.11);
    s.quadraticCurveTo(-0.7, -0.04, -1.62, -0.03);
    const poutre = new T.ExtrudeGeometry(s, {
      depth: 0.07,
      bevelEnabled: true,
      bevelSize: 0.014,
      bevelThickness: 0.014,
      bevelSegments: 3,
      curveSegments: 24,
    });
    poutre.translate(0, 0, -0.035);
    fleau.add(mesh(poutre, laiton));
    const moyeu = mesh(disque(0.12, 0.24), laiton);
    moyeu.rotation.x = PI / 2;
    const aiguille = mesh(new T.ConeGeometry(0.026, 0.62, 14), matiere.email("#e11d48"), 0, -0.31, 0.15);
    aiguille.rotation.z = PI;
    fleau.add(moyeu, aiguille);

    const plateau = () => {
      const p = new T.Group();
      g.add(p);
      p.add(mesh(new T.TorusGeometry(0.045, 0.012, 8, 20), laiton, 0, -0.03, 0));
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TOUR + PI / 6;
        p.add(tige(vec(0, -0.07, 0), vec(Math.cos(a) * 0.66, -1.19, Math.sin(a) * 0.66), 0.0085, laiton, 6));
      }
      const coupelle = [
        [0, -1.4],
        [0.32, -1.38],
        [0.56, -1.3],
        [0.7, -1.19],
        [0.665, -1.18],
        [0.54, -1.27],
        [0.3, -1.345],
        [0, -1.36],
      ];
      p.add(mesh(tourner(coupelle, 64, 0.006), laiton));
      return p;
    };
    const gauche = plateau();
    const droite = plateau();

    const formeL = formeLingot(0.42, 0.115, 0.18);
    const or = matiere.or();
    const lingots = LINGOTS.map(([x, rang, z, travers]) => {
      const m = mesh(formeL, or, x, -1.285 + rang * 0.117, z);
      m.rotation.y = (travers * PI) / 2;
      gauche.add(m);
      return m;
    });
    const formeP = formePiece(0.17, 0.072, 32);
    const violet = matiere.metal("#8b5cf6", { roughness: 0.25 });
    const pieces = [];
    for (let y = 0; y < 12; y++) {
      for (let k = 0; k < 4; k++) {
        const m = mesh(
          formeP,
          violet,
          PILES[k][0] + Math.sin(k * 7 + y * 3) * 0.008,
          -1.3 + y * 0.073,
          PILES[k][1]
        );
        droite.add(m);
        pieces.push(m);
      }
    }

    let angle = 0;
    let elan = 0;
    let ballant = 0;
    const garnir = (objets, nombre) => {
      objets.forEach((m, i) => {
        const but = i < nombre ? 1 : 0;
        const e = (m.userData.e = melanger(m.userData.e ?? 0, but, v.calme ? 1 : 0.18));
        m.visible = e > 0.02;
        m.scale.setScalar(Math.max(0.01, e));
      });
    };
    return (t, dt, k) => {
      const but = inclinaisonBalance(v.donnees);
      if (v.calme) {
        angle = but;
        elan = 0;
      } else {
        elan += ((but - angle) * 22 - elan * 2.1) * dt;
        angle += elan * dt;
      }
      fleau.rotation.z = angle;
      ballant = melanger(ballant, v.calme ? 0 : Math.sin(t * 1.1) * 0.012 - elan * 0.16, k);
      gauche.position.set(-BRAS * Math.cos(angle), HAUT_FLEAU - BRAS * Math.sin(angle) - 0.03, 0);
      droite.position.set(BRAS * Math.cos(angle), HAUT_FLEAU + BRAS * Math.sin(angle) - 0.03, 0);
      gauche.rotation.z = droite.rotation.z = ballant;
      const charge = chargeBalance(v.donnees.partBourse);
      garnir(lingots, charge.lingots);
      garnir(pieces, charge.pieces);
    };
  },
};

// ─── Lingot ──────────────────────────────────────────────────────────────────

/** Le dessus gravé : une image de couleur, et la même en creux pour le relief. */
function gravure(texte, creux) {
  return toile(
    1024,
    400,
    (x, w, h) => {
      x.fillStyle = creux ? "#fff" : "#ffcf66";
      x.fillRect(0, 0, w, h);
      x.fillStyle = x.strokeStyle = creux ? "#000" : "#8a5710";
      x.textAlign = "center";
      x.lineWidth = 7;
      x.strokeRect(36, 32, w - 72, h - 64);
      x.font = '700 212px "Fraunces Variable", Georgia, serif';
      x.fillText(texte, w / 2, 238, 880);
      x.font = '600 58px "Inter Variable", sans-serif';
      x.fillText("OR FIN  999,9", w / 2, 326);
    },
    { lineaire: creux }
  );
}

/** Donnees : { montant }. */
export const lingot = {
  options: {
    boite: [2.5, 1.5],
    regard: [0, 0.2, 0],
    direction: [0.22, 1.05, 1],
    champ: 22,
    berce: 0.22,
    sol: 0,
    ombre: 1.6,
  },
  construire(g, v) {
    g.add(mesh(formeLingot(), matiere.or({ roughness: 0.2 }), 0, 0.21, 0));
    const face = matiere.or({
      color: couleur("#ffffff"),
      bumpScale: 0.012,
      roughness: 0.26,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const plaque = mesh(new T.PlaneGeometry(1.34, 0.5), face, 0, 0.4215, 0);
    plaque.rotation.x = -PI / 2;
    plaque.castShadow = false;
    g.add(plaque);

    let grave = null;
    return () => {
      const texte = texteGrave(v.donnees.montant, v.discret);
      // Le montant est dans l'image : la feuille de style la floute dès l'appui
      // sur l'œil, le temps qu'elle soit redessinée (Volume.css).
      v.montantVisible = !v.discret;
      if (texte === grave) return;
      grave = texte;
      face.map?.dispose();
      face.bumpMap?.dispose();
      face.map = gravure(texte, false);
      face.bumpMap = gravure(texte, true);
      face.needsUpdate = true;
    };
  },
};

// ─── Tirelire ────────────────────────────────────────────────────────────────

const CYCLE_PIECE = 3.2;

/** Donnees : { epargne } — sans épargne positive, plus aucune pièce ne tombe. */
export const tirelire = {
  options: {
    boite: [3.1, 2.55],
    regard: [0.02, 1.05, 0],
    direction: [0.28, 0.22, 1],
    champ: 22,
    lacet: -0.25,
    berce: 0.22,
    sol: 0,
    ombre: 2,
  },
  construire(g, v) {
    const peau = matiere.email("#ff8fab", { roughness: 0.3 });
    const fonce = matiere.email("#f26d8f", { roughness: 0.3 });
    const noir = new T.MeshStandardMaterial({ color: couleur("#1b1020"), roughness: 0.15 });
    const blanc = new T.MeshBasicMaterial({ color: 0xffffff });
    const boule = (r, x, y, z, sx = 1, sy = 1, sz = 1, m = peau) => {
      const o = mesh(new T.SphereGeometry(r, 48, 32), m, x, y, z);
      o.scale.set(sx, sy, sz);
      g.add(o);
    };
    boule(0.82, -0.08, 0.98, 0, 1.16, 0.95, 0.98);
    boule(0.5, 0.72, 1.1, 0, 1.02, 0.98, 1.02);
    const groin = mesh(disque(0.215, 0.24, 40, 0.05), fonce, 1.2, 1.03, 0);
    groin.rotation.z = PI / 2 - 0.06;
    g.add(groin);
    for (const z of [-0.08, 0.08]) boule(0.036, 1.322, 1.045, z, 0.5, 1.3, 1, noir);
    for (const z of [-1, 1]) {
      boule(0.058, 1.03, 1.3, z * 0.3, 0.8, 1, 0.8, noir);
      boule(0.017, 1.075, 1.325, z * 0.315, 1, 1, 1, blanc);
      const oreille = mesh(new T.ConeGeometry(0.18, 0.36, 24), peau, 0.63, 1.62, z * 0.29);
      oreille.scale.z = 0.42;
      oreille.rotation.set(z * 0.42, z * -0.35, 0.12);
      g.add(oreille);
      for (const x of [-0.58, 0.48]) {
        g.add(
          mesh(
            tourner(
              [
                [0, 0],
                [0.15, 0],
                [0.17, 0.08],
                [0.185, 0.42],
                [0, 0.46],
              ],
              32,
              0.03
            ),
            fonce,
            x,
            0,
            z * 0.4
          )
        );
      }
    }
    const queue = new T.CatmullRomCurve3(
      Array.from({ length: 26 }, (_, i) => {
        const a = (i / 25) * TOUR * 1.6;
        return vec(-1 - 0.012 * i, 1.16 + Math.sin(a) * 0.09, Math.cos(a) * 0.09);
      })
    );
    g.add(mesh(new T.TubeGeometry(queue, 60, 0.032, 10), fonce));
    g.add(mesh(boite(0.46, 0.03, 0.085, 0.014, 2), noir, -0.1, 1.752, 0));

    // La pièce est coupée au ras de la fente : elle entre, elle ne traverse pas.
    const piece = mesh(
      formePiece(0.26, 0.055),
      matiere.or({ clippingPlanes: [new T.Plane(vec(0, 1, 0), -1.75)] }),
      -0.1,
      3,
      0
    );
    g.add(piece);
    return (t) => {
      const a = v.calme ? 0.35 : t % CYCLE_PIECE;
      const y = a < 0.9 ? 2.95 - 0.62 * lisser(a / 0.6) : a < 1.5 ? 2.33 - (a - 0.9) * 1.5 : 0;
      const tombe = v.donnees.epargne > 0;
      piece.visible = tombe && y > 1.42;
      piece.position.y = y;
      piece.rotation.set(PI / 2, 0, borner(a, 0, 0.9) * 3);
      const gonfle = tombe && a > 1.35 && a < 1.75 ? Math.sin(((a - 1.35) / 0.4) * PI) * 0.028 : 0;
      g.scale.set(1 + gonfle, 1 - gonfle, 1 + gonfle);
    };
  },
};
