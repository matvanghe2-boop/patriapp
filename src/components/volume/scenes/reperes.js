import * as T from "three";
import { PI, TOUR, boite, couleur, matiere, melanger, mesh, toile } from "../formes";
import { MOIS } from "../cadence";

/** Abonnements — les planètes. */

// ─── Planètes ────────────────────────────────────────────────────────────────

function halo() {
  return toile(256, 256, (x, w) => {
    const d = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    d.addColorStop(0, "rgba(255,190,80,.85)");
    d.addColorStop(0.35, "rgba(255,160,50,.28)");
    d.addColorStop(1, "rgba(255,150,40,0)");
    x.fillStyle = d;
    x.fillRect(0, 0, w, w);
  });
}

/**
 * Donnees : { planetes: [{ id, nom, texte, mensuel, jour, couleur }], nbJours, impose: { jour, geste } }.
 *
 * Une planète par abonnement, plus grosse s'il coûte plus cher. Le rayon de
 * lumière est le jour montré : une planète qui le traverse est prélevée. Celle
 * qui n'a rien ce mois-ci (`jour` nul) reste rangée au fond.
 */
export const planetes = {
  options: {
    boite: [9.9, 6.1],
    boiteEtroite: [9.4, 6.4],
    seuil: 1.6,
    ecarter: true,
    regard: [0, -0.25, 0],
    direction: [0, 0.5, 1],
    champ: 26,
    lacet: 0.2,
    berce: 0.1,
    soleil: 0.5,
  },
  cle: (d) => d.planetes,
  construire(g, v) {
    const { planetes: liste, nbJours } = v.donnees;
    const feu = new T.MeshStandardMaterial({
      color: couleur("#ffb020"),
      emissive: couleur("#ff9d1c"),
      emissiveIntensity: 1.15,
      roughness: 0.5,
    });
    const soleil = new T.Mesh(new T.SphereGeometry(0.66, 48, 32), feu);
    const lueur = new T.Sprite(
      new T.SpriteMaterial({
        map: halo(),
        color: couleur("#ffc35c"),
        transparent: true,
        depthWrite: false,
        opacity: 0.75,
      })
    );
    lueur.scale.setScalar(3.4);
    g.add(soleil, lueur, new T.PointLight(couleur("#ffd9a0"), 2.2, 20, 1.1));

    const rayon = new T.MeshStandardMaterial({
      color: couleur("#ffb938"),
      emissive: couleur("#ffb938"),
      emissiveIntensity: 0.7,
    });
    g.add(mesh(boite(0.05, 0.02, 4.2, 0.009, 1), rayon, 0, 0, 2.85));
    const bout = new T.Object3D();
    bout.position.set(0, 0.02, 4.98);
    g.add(bout);
    const legende = v.etiquette(bout, "volume-etiquette-axe");
    legende.dessous = true;

    const laiton = matiere.laiton({ roughness: 0.35 });
    const maximum = Math.max(0.01, ...liste.map((p) => p.mensuel));
    // Les deux plus chers portent un anneau.
    const anneles = [...liste].sort((a, b) => b.mensuel - a.mensuel).slice(0, 2);
    const astres = liste.map((p, i) => {
      const orbite = liste.length > 1 ? melanger(1.3, 4.35, i / (liste.length - 1)) : 2.4;
      const taille = 0.14 + Math.sqrt(p.mensuel / maximum) * 0.36;
      g.add(mesh(new T.TorusGeometry(orbite, 0.011, 8, 140).rotateX(PI / 2), laiton));
      const astre = new T.Group();
      const m = matiere.email(p.couleur, { emissive: couleur(p.couleur), emissiveIntensity: 0.12 });
      const boule = mesh(new T.SphereGeometry(taille, 40, 28), m);
      astre.add(boule);
      const annele = anneles.includes(p) && liste.length > 2;
      if (annele) {
        const a = mesh(
          new T.RingGeometry(taille * 1.35, taille * 1.85, 64),
          matiere.metal("#d8a45c", { side: T.DoubleSide, roughness: 0.45 })
        );
        a.rotation.x = -1.15;
        astre.add(a);
      }
      const attache = new T.Object3D();
      astre.add(attache);
      g.add(astre);
      const etiquette = v.etiquette(attache);
      etiquette.ecrire(p.nom, p.texte);
      return { p, orbite, taille, astre, boule, m, attache, etiquette };
    });

    let jour = v.donnees.impose.jour;
    let geste = v.donnees.impose.geste;
    let pause = MOIS.pause;
    let annonce = null;
    // Le mois défile une fois, puis l'objet se repose sur le jour demandé.
    let parcouru = 0;
    return (t, dt) => {
      const { impose } = v.donnees;
      if (impose.geste !== geste) {
        geste = impose.geste;
        jour = impose.jour;
        pause = MOIS.pause;
        parcouru = 0;
      } else if (pause > 0) pause -= dt;
      else if (!v.calme && parcouru < nbJours) {
        v.animer(1);
        parcouru += dt * MOIS.joursParSeconde;
        jour += dt * MOIS.joursParSeconde;
        if (jour >= nbJours + 1) jour = 1;
        if (parcouru >= nbJours) jour = impose.jour;
      }
      if (v.calme) jour = impose.jour;
      const entier = Math.min(nbJours, Math.floor(jour));
      if (entier !== annonce) {
        annonce = entier;
        legende.ecrire(`le ${entier}`);
        v.evenement(entier);
      }
      soleil.scale.setScalar(1 + (v.calme ? 0 : Math.sin(t * 1.7) * 0.018));
      for (const o of astres) {
        const prevu = o.p.jour != null;
        const a = prevu ? ((jour - o.p.jour) / nbJours) * TOUR : PI * 0.86;
        o.astre.position.set(Math.sin(a) * o.orbite, 0, Math.cos(a) * o.orbite);
        o.boule.rotation.y = t * 0.6;
        const devant = Math.cos(a) > -0.1;
        o.etiquette.dessous = devant;
        o.attache.position.y = devant ? -o.taille * 1.25 - 0.05 : o.taille + 0.08;
        const demi = nbJours / 2;
        const ecart = Math.abs(((((jour - (o.p.jour ?? 0) + demi) % nbJours) + nbJours) % nbJours) - demi);
        const eclat = prevu ? Math.max(0, 1 - ecart / 0.9) : 0;
        o.astre.scale.setScalar(1 + eclat * 0.4);
        o.m.emissiveIntensity = 0.12 + eclat * 0.9;
      }
    };
  },
};
