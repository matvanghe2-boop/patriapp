import * as T from "three";
import { pasLingots, repartirPieces } from "../../../lib/volume";
import {
  PI,
  TOUR,
  boite,
  borner,
  couleur,
  disque,
  formeLingot,
  formePiece,
  hasard,
  lisser,
  matiere,
  melanger,
  mesh,
  tige,
  tourner,
  vec,
} from "../formes";

/** Compte courant et livrets — la trieuse de pièces et le coffre. */

// ─── Trieuse ─────────────────────────────────────────────────────────────────

const HAUT_TUBE = 2.35;
const PAS_PIECE = 0.0735;
const FOND = 0.085;

/** Donnees : { tubes: [{ id, nom, montant, texte, couleur }] }, `texte` étant le montant écrit. */
export const trieuse = {
  options: {
    boite: [11.6, 5.4],
    boiteEtroite: [7.5, 4.75, 0.1, 1.68],
    refaireEtroit: true,
    regard: [0.1, 1.47, 0],
    direction: [0, 0.13, 1],
    champ: 20,
    berce: 0.05,
    sol: -0.28,
    ombre: 6,
  },
  cle: (d) => d.tubes.map((t) => `${t.id}:${t.montant}`).join("|"),
  construire(g, v) {
    const { tubes: lignes } = v.donnees;
    const n = lignes.length;
    const laiton = matiere.laiton();
    const verre = matiere.verre();
    // Sept tubes au plus, qui se partagent toujours la même longueur de socle.
    const ecart = (v.etroit ? 5.25 : 8.1) / Math.max(5, n - 1);
    const Q = v.etroit ? 0 : 1.5;
    const place = (i) => 0.1 + ecart * (i - (n - 1) / 2);
    g.add(mesh(boite(6.9 + Q * 2.1, 0.28, 1.15, 0.07, 4), matiere.bois(), 0.12, -0.14, 0));
    g.add(mesh(boite(6.6 + Q * 2.1, 0.035, 0.92, 0.015, 2), laiton, 0.12, 0.012, 0));

    const formeP = formePiece(0.29, 0.072, 36);
    const quantites = repartirPieces(lignes);
    const tubes = lignes.map((ligne, i) => {
      const x = place(i);
      g.add(
        mesh(
          tourner(
            [
              [0.31, 0],
              [0.42, 0],
              [0.42, 0.07],
              [0.37, 0.13],
              [0.345, 0.13],
              [0.345, 0.03],
            ],
            48,
            0.012
          ),
          laiton,
          x,
          0.02,
          0
        )
      );
      const paroi = mesh(
        new T.CylinderGeometry(0.335, 0.335, HAUT_TUBE, 48, 1, true),
        verre,
        x,
        0.05 + HAUT_TUBE / 2,
        0
      );
      paroi.castShadow = false;
      paroi.renderOrder = 3;
      g.add(
        paroi,
        mesh(new T.TorusGeometry(0.335, 0.022, 10, 48).rotateX(PI / 2), laiton, x, 0.05 + HAUT_TUBE, 0)
      );
      const pile = new T.InstancedMesh(
        formeP,
        matiere.metal(ligne.couleur, { metalness: 0.8, roughness: 0.28 }),
        40
      );
      pile.castShadow = pile.receiveShadow = true;
      pile.count = 0;
      g.add(pile);
      const pied = new T.Object3D();
      pied.position.set(x, -0.36, 0.62);
      g.add(pied);
      const etiquette = v.etiquette(pied, "volume-etiquette-tube");
      etiquette.dessous = true;
      etiquette.ecrire(ligne.nom, ligne.texte);
      return { x, pile, n: 0 };
    });

    // Rail incliné et entonnoir.
    const ra = vec(-3.3 - Q, 3.4);
    const rb = vec(3.05 + Q, 2.86);
    const hauteurRail = (x) => melanger(ra.y, rb.y, (x - ra.x) / (rb.x - ra.x));
    for (const z of [-0.1, 0.1])
      g.add(tige(vec(ra.x, ra.y - 0.3, z), vec(rb.x, rb.y - 0.3, z), 0.022, laiton));
    g.add(tige(vec(ra.x, 3.46, -0.14), vec(rb.x, 2.92, -0.14), 0.016, laiton));
    for (const x of [-3.02 - Q, 3 + Q]) {
      const h = hauteurRail(x) - 0.3;
      g.add(mesh(new T.CylinderGeometry(0.045, 0.055, h, 20), laiton, x, h / 2, -0.16));
      g.add(mesh(disque(0.11, 0.05), laiton, x, 0.04, -0.16));
    }
    const entonnoir = [
      [0.17, 0],
      [0.2, 0.24],
      [0.52, 0.66],
      [0.55, 0.7],
      [0.52, 0.71],
      [0.49, 0.67],
      [0.17, 0.25],
      [0.14, 0],
    ];
    g.add(mesh(tourner(entonnoir, 48, 0.008), laiton, -3.05 - Q, 3.42, 0));

    // Les pièces arrivent mélangées, comme les dépenses dans un mois.
    const r = hasard(9);
    const file = quantites
      .flatMap((q, i) => Array.from({ length: q }, (_, k) => [r() + k * 0.02, i]))
      .sort((a, b) => a[0] - b[0])
      .map((f) => f[1]);
    const enVol = [];
    const d = new T.Object3D();
    let attente = 0;
    const poser = (tube) => {
      const k = tube.n++;
      d.rotation.set(Math.sin(k * 12.9) * 0.02, k * 2.4, Math.sin(k * 7.7) * 0.02);
      d.position.set(tube.x + Math.sin(k * 5.1) * 0.015, FOND + k * PAS_PIECE, Math.cos(k * 3.7) * 0.015);
      d.updateMatrix();
      tube.pile.setMatrixAt(k, d.matrix);
      tube.pile.instanceMatrix.needsUpdate = true;
      tube.pile.count = tube.n;
    };

    return (t, dt) => {
      if (v.calme) {
        for (const o of enVol.splice(0)) {
          g.remove(o.m);
          poser(tubes[o.i]);
        }
        for (const i of file.splice(0)) poser(tubes[i]);
        return;
      }
      attente -= dt;
      if (file.length && attente <= 0) {
        attente = 0.075;
        const i = file.shift();
        const m = mesh(formeP, tubes[i].pile.material);
        g.add(m);
        enVol.push({ m, i, x: -3.05 - Q, y: 4.3, phase: "chute", vit: 0, roule: 0, bascule: 0 });
      }
      for (let j = enVol.length - 1; j >= 0; j--) {
        const o = enVol[j];
        const tube = tubes[o.i];
        if (o.phase === "chute") {
          o.vit += 9 * dt;
          o.y -= o.vit * dt;
          if (o.y <= hauteurRail(o.x)) {
            o.y = hauteurRail(o.x);
            o.phase = "rail";
            o.vit = 2.6;
          }
          o.m.rotation.set(PI / 2, 0, 0);
        } else if (o.phase === "rail") {
          o.vit += 2.2 * dt;
          o.x += o.vit * dt;
          o.y = hauteurRail(o.x);
          o.roule -= (o.vit * dt) / 0.29;
          o.m.rotation.set(PI / 2, o.roule, 0);
          if (o.x >= tube.x) {
            o.x = tube.x;
            o.phase = "tube";
            o.vit = 0;
          }
        } else {
          o.vit += 11 * dt;
          o.y -= o.vit * dt;
          o.bascule = Math.min(1, o.bascule + dt * 4.5);
          o.m.rotation.set((PI / 2) * (1 - lisser(o.bascule)), o.roule, 0);
          if (o.y <= FOND + tube.n * PAS_PIECE) {
            poser(tube);
            g.remove(o.m);
            enVol.splice(j, 1);
            continue;
          }
        }
        o.m.position.set(o.x, o.y, 0);
      }
    };
  },
};

// ─── Coffre ──────────────────────────────────────────────────────────────────

/** Trente places de lingots, en pyramide sur trois rangs de profondeur, les plus basses d'abord. */
const PLACES_LINGOTS = [];
for (let y = 0; y < 4; y++) {
  for (let z = 0; z < 3; z++) {
    for (let x = 0; x < 4 - y; x++)
      PLACES_LINGOTS.push([(x - (3 - y) / 2) * 0.8, -1.01 + y * 0.255, -1.3 - z * 0.72]);
  }
}

/** Donnees : { total }. En mode discret, la porte se referme. */
export const coffre = {
  options: {
    boite: [6.6, 5],
    regard: [-0.6, 0.02, 0],
    direction: [0.2, 0.1, 1],
    champ: 26,
    berce: 0.1,
    ombre: 6,
    soleilEn: [4, 6, 8],
    soleil: 1.3,
  },
  construire(g, v) {
    const acier = matiere.acier({ roughness: 0.3 });
    const bleu = matiere.metal("#2f3c86", { metalness: 0.7, roughness: 0.36 });
    const or = matiere.or();
    const couche = (o) => {
      o.rotation.x = PI / 2;
      return o;
    };

    // Le mur et l'intérieur.
    const mur = new T.Shape();
    mur.moveTo(-14, -9);
    mur.lineTo(14, -9);
    mur.lineTo(14, 9);
    mur.lineTo(-14, 9);
    const trou = new T.Path();
    trou.absarc(0, 0, 2.02, 0, TOUR, true);
    mur.holes.push(trou);
    g.add(
      mesh(
        new T.ExtrudeGeometry(mur, { depth: 0.7, bevelEnabled: false, curveSegments: 64 }),
        bleu,
        0,
        0,
        -0.75
      )
    );
    g.add(
      couche(
        mesh(
          tourner(
            [
              [2.02, -0.6],
              [2.02, 0.12],
              [2.12, 0.17],
              [2.34, 0.17],
              [2.4, 0.1],
              [2.4, -0.05],
            ],
            96,
            0.03
          ),
          acier
        )
      )
    );
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TOUR;
      g.add(couche(mesh(disque(0.065, 0.09, 24, 0.02), acier, Math.cos(a) * 2.62, Math.sin(a) * 2.62, 0)));
    }
    const chambre = couche(
      mesh(
        new T.CylinderGeometry(2.05, 2.05, 3.4, 64, 1, true),
        new T.MeshStandardMaterial({
          color: couleur("#39408f"),
          metalness: 0.6,
          roughness: 0.45,
          side: T.BackSide,
        }),
        0,
        0,
        -2.4
      )
    );
    chambre.castShadow = false;
    g.add(chambre);
    for (const z of [-1.6, -2.6, -3.6]) g.add(mesh(new T.TorusGeometry(2.02, 0.035, 10, 64), acier, 0, 0, z));
    const fond = mesh(new T.CircleGeometry(2.05, 64), matiere.mat("#3a3f97"), 0, 0, -4.05);
    fond.castShadow = false;
    g.add(fond, mesh(boite(3.4, 0.12, 3.1, 0.03, 2), matiere.bois(), 0, -1.2, -2.3));
    const lampe = new T.PointLight(couleur("#ffcf80"), 0, 9, 1.6);
    lampe.position.set(0, 1.4, -1.2);
    g.add(lampe);
    const formeL = formeLingot(0.76, 0.25, 0.6125);
    const lingots = PLACES_LINGOTS.map((p) => mesh(formeL, or, ...p));
    g.add(...lingots);

    // La porte, sur son pivot.
    const pivot = new T.Group();
    pivot.position.set(-2.2, 0, 0.16);
    const porte = new T.Group();
    porte.position.x = 2.2;
    pivot.add(porte);
    g.add(pivot);
    const rond = (r, h, m, z, e = 0.03) => porte.add(couche(mesh(disque(r, h, 96, e), m, 0, 0, z)));
    rond(1.95, 0.6, acier, -0.22);
    rond(2.3, 0.18, bleu, 0.12);
    rond(1.72, 0.12, acier, 0.25);
    rond(1.24, 0.1, bleu, 0.34);
    rond(0.5, 0.1, acier, 0.42);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TOUR;
      porte.add(couche(mesh(disque(0.06, 0.08, 20, 0.02), or, Math.cos(a) * 2.02, Math.sin(a) * 2.02, 0.23)));
    }
    const penes = Array.from({ length: 12 }, (_, i) => {
      const o = new T.Group();
      o.rotation.z = (i / 12) * TOUR;
      const b = mesh(disque(0.12, 0.5, 24, 0.03), or, 0, 0, -0.3);
      b.rotation.z = PI / 2;
      o.add(b);
      porte.add(o);
      return b;
    });
    porte.add(mesh(new T.TorusGeometry(1.5, 0.05, 14, 90), or, 0, 0, -0.53));
    rond(0.55, 0.1, bleu, -0.56);
    for (let i = 0; i < 8; i++) {
      const [c, s] = [Math.cos((i / 8) * TOUR), Math.sin((i / 8) * TOUR)];
      porte.add(couche(mesh(disque(0.075, 0.1, 20, 0.02), or, c * 1.74, s * 1.74, -0.55)));
      porte.add(tige(vec(c * 0.5, s * 0.5, -0.55), vec(c * 1.46, s * 1.46, -0.55), 0.045, acier, 14));
    }
    const volant = new T.Group();
    volant.position.z = 0.66;
    porte.add(volant);
    volant.add(mesh(new T.TorusGeometry(0.8, 0.07, 18, 72), or));
    for (let i = 0; i < 5; i++) {
      const [c, s] = [Math.cos((i / 5) * TOUR), Math.sin((i / 5) * TOUR)];
      volant.add(tige(vec(c * 0.15, s * 0.15), vec(c * 0.98, s * 0.98), 0.045, or, 14));
      volant.add(mesh(new T.SphereGeometry(0.095, 20, 14), or, c, s, 0));
    }
    volant.add(
      couche(
        mesh(
          tourner(
            [
              [0, -0.25],
              [0.22, -0.25],
              [0.2, 0.08],
              [0.12, 0.16],
              [0, 0.17],
            ],
            40,
            0.02
          ),
          acier
        )
      )
    );
    for (const y of [-1.05, 1.05]) g.add(mesh(disque(0.15, 0.7, 32, 0.03), acier, -2.44, y, 0.2));

    // `ouverture` va de 0 (fermé) à 1 : le volant tourne, les pênes rentrent, la porte s'ouvre.
    let ouverture = 0;
    return (t, dt) => {
      const but = v.discret ? 0 : 1;
      ouverture = v.calme ? but : borner(ouverture + borner(but - ouverture, -dt / 2.4, dt / 2.4));
      volant.rotation.z = -lisser(ouverture / 0.4) * TOUR * 1.25;
      const sortie = 1 - lisser((ouverture - 0.2) / 0.25);
      for (const b of penes) b.position.x = 1.62 + 0.38 * sortie;
      pivot.rotation.y = -lisser((ouverture - 0.4) / 0.6) * 1.95;
      lampe.intensity = lisser((ouverture - 0.4) / 0.5) * 2.6;
      const { nombre } = pasLingots(v.donnees.total, PLACES_LINGOTS.length);
      lingots.forEach((m, i) => {
        m.visible = i < nombre;
      });
    };
  },
};
