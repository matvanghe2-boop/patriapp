import * as T from "three";
import { repartirPieces } from "../../../lib/volume";
import {
  PI,
  boite,
  disque,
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

/** Compte courant — la trieuse de pièces. */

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
      if (file.length || enVol.length) v.animer(1);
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
