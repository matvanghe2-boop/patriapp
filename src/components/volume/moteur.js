import * as T from "three";
import { appareilEconome, effetsVivants } from "../../lib/mouvement";
import { defilementEnCours } from "../../lib/decorCalme";
import { quandLibre } from "../../lib/tempsMort";
import { VEILLE, eveille, imageDue } from "./cadence";
import { compiler } from "./compilation";
import { PI, TOUR, couleur, vec, vider } from "./formes";

/**
 * Le moteur des objets 3D : UN SEUL rendu WebGL pour toute l'application.
 *
 * Un navigateur n'accorde qu'une poignée de contextes WebGL par page ; douze
 * objets, plus une médaille par badge, les épuiseraient. Chaque objet a donc
 * un simple canvas 2D, où l'on recopie l'image rendue pour lui.
 *
 * Rien ne tourne pour rien : une vue hors de l'écran ne dessine pas, un objet
 * sans geste ni nouvelle donnée se rendort (voir cadence.js), et la boucle s'arrête quand plus
 * personne n'a rien à dessiner. Animations coupées, effets sobres ou appareil
 * économe : une image fixe, redessinée seulement quand les données changent.
 *
 * Rien ne fige la page non plus : les objets s'installent un par un dans les
 * temps morts, et n'apparaissent qu'une fois leurs matières compilées par la
 * carte graphique, de son côté (voir compilation.js).
 *
 * CHARGÉ À LA DEMANDE avec three.js (voir catalogue.js et Volume.jsx).
 *
 * Une scène : { options, cle(donnees), construire(groupe, vue) → image(t, dt, k) }.
 *  · `cle` : quand elle change, l'objet est reconstruit ; sinon `image` lit
 *    simplement `vue.donnees`.
 *  · options : boite [largeur, hauteur] à faire tenir dans le cadre, regard,
 *    direction (vers la caméra), champ, lacet, berce, libre, sol, ombre,
 *    ecarter (les étiquettes s'écartent au lieu de se recouvrir)…
 */

const VUES = new Set();
const RATIO_MAX = 1.75;
let rendu = null;
let reflets = null;
let largeur = 0;
let hauteur = 0;

/** Un petit studio photo — panneaux lumineux — qui ne sert qu'aux reflets des métaux. */
function studio() {
  const s = new T.Scene();
  s.background = couleur("#141a2b");
  const panneau = (c, k, w, h, x, y, z) => {
    const m = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ color: couleur(c).multiplyScalar(k), side: T.DoubleSide })
    );
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  panneau("#fff3df", 11, 5, 3, -1, 7, 3);
  panneau("#ffffff", 7, 1.6, 6, -7, 2.5, 2);
  panneau("#ffd9a8", 5, 1.6, 6, 7, 1.5, 1);
  panneau("#9db4ff", 3, 9, 2, 0, 1, -8);
  panneau("#ffffff", 3.2, 4, 1, 2, 2.6, 8);
  panneau("#5a6b96", 0.5, 14, 14, 0, -6, 0);
  panneau("#e9ecf2", 0.85, 16, 9, 0, 1, 11);
  const g = new T.PMREMGenerator(rendu);
  const carte = g.fromScene(s, 0.025).texture;
  g.dispose();
  vider(s);
  return carte;
}

function demarrer() {
  if (rendu) return;
  rendu = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  rendu.setPixelRatio(1);
  // Relire le journal de chaque matière attend la carte graphique : compilation.js
  // vérifie le résultat une fois qu'elle a fini.
  rendu.debug.checkShaderErrors = false;
  rendu.outputEncoding = T.sRGBEncoding;
  rendu.toneMapping = T.ACESFilmicToneMapping;
  rendu.toneMappingExposure = 1.08;
  rendu.shadowMap.enabled = true;
  rendu.shadowMap.type = T.PCFSoftShadowMap;
  rendu.setClearColor(0, 0);
  rendu.localClippingEnabled = true;
  rendu.setScissorTest(true);
  reflets = studio();

  // La carte graphique peut reprendre son contexte (mise en veille, pilote) :
  // three.js recharge les formes, mais pas les reflets calculés.
  rendu.domElement.addEventListener("webglcontextrestored", () => {
    reflets = studio();
    for (const v of VUES) {
      if (!v.scene) continue;
      v.scene.environment = reflets;
      v.prete = compiler(rendu, v.scene, v.camera);
    }
    toutReveiller();
  });
  // Réglages d'apparence (sur <html>) et mode discret (sur <body>).
  const guet = new MutationObserver(toutReveiller);
  guet.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-mouvement", "data-effets"],
  });
  guet.observe(document.body, { attributes: true, attributeFilter: ["class"] });
  document.addEventListener("visibilitychange", () => {
    avant = performance.now();
  });
}

const immobile = () => !effetsVivants() || appareilEconome();
const estDiscret = () => document.body.classList.contains("ghost-mode");

/** Étiquette HTML accrochée à un point de l'objet : du texte net, et floutable. */
function creerEtiquette(cadre, repere, classe) {
  const e = document.createElement("span");
  e.className = `volume-etiquette ${classe}`;
  e.setAttribute("aria-hidden", "true");
  const nom = document.createElement("span");
  const valeur = document.createElement("b");
  valeur.className = "ghost-blur";
  e.append(nom, valeur);
  cadre.append(e);
  const l = {
    e,
    repere,
    dessous: false,
    visible: null,
    demi: null,
    ecrit: null,
    ecart: 0,
    /** `prive` : un montant, caviardé en mode discret. Un pourcentage de marché ne l'est pas. */
    ecrire(texte, chiffre = "", { prive = true } = {}) {
      if (l.ecrit === texte + chiffre) return;
      l.ecrit = texte + chiffre;
      l.demi = null;
      nom.textContent = texte;
      valeur.textContent = chiffre;
      valeur.hidden = !chiffre;
      valeur.className = prive ? "ghost-blur" : "";
    },
  };
  return l;
}

export function creerVue(cadre, definition, donnees, { pret, evenement, panne } = {}) {
  const o = definition.options;
  const toile = document.createElement("canvas");
  toile.setAttribute("aria-hidden", "true");
  cadre.prepend(toile);

  const v = {
    cadre,
    toile,
    o,
    donnees,
    pinceau: toile.getContext("2d"),
    ecran: false,
    lacet: 0,
    vitesse: 0,
    but: null,
    t: 0,
    force: 3,
    eveil: VEILLE,
    trace: JSON.stringify(donnees),
    /** Les matières sont-elles compilées ? Interrogée à chaque image tant que non. */
    prete: () => false,
    actif: 0,
    prise: false,
    etroit: false,
    calme: immobile(),
    discret: estDiscret(),
    etiquettes: [],
    evenement: (...a) => evenement?.(...a),
    reveiller() {
      v.force = 4;
      lancer();
    },
    /** Un geste, une donnée, un retour à l'écran : l'objet revit quelques secondes. */
    veiller() {
      v.eveil = VEILLE;
      v.reveiller();
    },
    /** Une animation en cours : pas de sommeil avant `duree` secondes. */
    animer(duree) {
      v.actif = Math.max(v.actif, duree);
      lancer();
    },
    etiquette(repere, classe = "") {
      const l = creerEtiquette(cadre, repere, classe);
      v.etiquettes.push(l);
      return l;
    },
  };

  const estEtroit = () => !!o.boiteEtroite && cadre.clientWidth / cadre.clientHeight < (o.seuil || 2);

  function construire() {
    for (const l of v.etiquettes.splice(0)) l.e.remove();
    vider(v.groupe);
    vider(v.fixe);
    v.cle = definition.cle?.(v.donnees);
    v.image = definition.construire(v.groupe, v) || (() => {});
    v.prete = compiler(rendu, v.scene, v.camera);
  }

  function dimensionner() {
    const [w, h] = [cadre.clientWidth, cadre.clientHeight];
    if (!w || !h || !v.scene) return;
    const etroit = estEtroit();
    if (etroit !== v.etroit) {
      v.etroit = etroit;
      if (o.refaireEtroit) construire();
    }
    const d = Math.min(window.devicePixelRatio || 1, RATIO_MAX);
    v.w = w;
    v.h = h;
    v.pw = toile.width = Math.round(w * d);
    v.ph = toile.height = Math.round(h * d);
    const b = etroit ? o.boiteEtroite : o.boite;
    const k = Math.tan(((o.champ || 26) * PI) / 360);
    const recul = Math.max(b[1] / 2 / k, b[0] / 2 / (k * (w / h)));
    const regard = vec(...(o.regard || [0, 0, 0]));
    if (b[2] != null) regard.x = b[2];
    if (b[3] != null) regard.y = b[3];
    v.camera.aspect = w / h;
    v.camera.position.copy(regard).addScaledVector(vec(...(o.direction || [0, 0.2, 1])).normalize(), recul);
    v.camera.lookAt(regard);
    v.camera.updateProjectionMatrix();
    for (const l of v.etiquettes) l.demi = null;
    // Le téléphone pivoté : la montagne a le temps de se recentrer avant de se rendormir.
    v.veiller();
  }

  function installer() {
    v.scene = new T.Scene();
    v.scene.environment = reflets;
    v.camera = new T.PerspectiveCamera(o.champ || 26, 1, 0.1, 120);
    v.groupe = new T.Group();
    v.fixe = new T.Group();
    v.scene.add(v.groupe, v.fixe);
    const soleil = (v.soleil = new T.DirectionalLight(couleur("#fff2df"), o.soleil ?? 1.5));
    soleil.position.set(...(o.soleilEn || [-3.5, 7, 5]));
    if (o.ombre) {
      soleil.castShadow = true;
      const c = soleil.shadow.camera;
      c.left = c.bottom = -o.ombre;
      c.right = c.top = o.ombre;
      c.near = 0.5;
      c.far = 30;
      soleil.shadow.mapSize.set(1024, 1024);
      soleil.shadow.bias = -0.0005;
      soleil.shadow.normalBias = 0.02;
      soleil.shadow.radius = 4;
    }
    v.scene.add(soleil);
    if (o.sol != null) {
      const p = new T.Mesh(new T.PlaneGeometry(40, 40), new T.ShadowMaterial({ opacity: 0.42 }));
      p.rotation.x = -PI / 2;
      p.position.y = o.sol;
      p.receiveShadow = true;
      v.scene.add(p);
    }
    v.etroit = estEtroit();
    construire();
    dimensionner();
  }

  // ── Écran, taille, doigt et souris ─────────────────────────────────────────
  const taille = new ResizeObserver(dimensionner);
  const etape = (travail) => () => {
    if (!VUES.has(v)) return;
    try {
      travail();
    } catch (e) {
      v.tomber(e);
    }
  };
  const guetEcran = new IntersectionObserver(
    ([e]) => {
      v.ecran = e.isIntersecting;
      if (!v.ecran) return;
      if (v.scene) {
        v.surEntree?.();
        v.veiller();
      } else if (!v.demandee) {
        v.demandee = true;
        // Chacun son tour : trois objets sur un même écran se construisaient
        // dans la même image, en plein changement d'onglet.
        if (!rendu) quandLibre(etape(demarrer));
        quandLibre(
          etape(() => {
            demarrer();
            installer();
            taille.observe(cadre);
            if (!v.ecran) return;
            v.surEntree?.();
            v.reveiller();
          })
        );
      }
    },
    { rootMargin: "80px" }
  );
  guetEcran.observe(cadre);

  let x0 = 0;
  const bouger = (e) => {
    const d = (e.clientX - x0) * 0.009;
    x0 = e.clientX;
    v.lacet += d;
    v.vitesse = d;
    v.veiller();
  };
  const lacher = () => {
    v.prise = false;
    window.removeEventListener("pointermove", bouger);
    window.removeEventListener("pointerup", lacher);
    window.removeEventListener("pointercancel", lacher);
    v.reveiller();
  };
  const saisir = (e) => {
    v.prise = true;
    v.but = null;
    x0 = e.clientX;
    window.addEventListener("pointermove", bouger);
    window.addEventListener("pointerup", lacher);
    window.addEventListener("pointercancel", lacher);
  };
  const survoler = () => {
    v.surSurvol?.();
    if (v.scene) v.veiller();
  };
  cadre.addEventListener("pointerdown", saisir);
  cadre.addEventListener("pointerenter", survoler);

  /** Un objet qui échoue se retire, et rend sa place au visuel à plat ; les autres continuent. */
  v.tomber = (e) => {
    console.warn("Objet 3D arrêté :", e);
    VUES.delete(v);
    panne?.();
  };
  v.premiereImage = () => {
    v.premiereImage = null;
    pret?.();
  };
  VUES.add(v);

  return {
    maj(nouvelles) {
      v.donnees = nouvelles;
      if (!v.scene) return;
      if (definition.cle && definition.cle(nouvelles) !== v.cle) construire();
      // Un écran qui se redessine sans rien changer ne réveille pas l'objet.
      const trace = JSON.stringify(nouvelles);
      if (trace !== v.trace) v.veiller();
      v.trace = trace;
      v.reveiller();
    },
    detruire() {
      VUES.delete(v);
      guetEcran.disconnect();
      taille.disconnect();
      lacher();
      clearTimeout(v.minuteur);
      cadre.removeEventListener("pointerdown", saisir);
      cadre.removeEventListener("pointerenter", survoler);
      for (const l of v.etiquettes) l.e.remove();
      toile.remove();
      if (v.scene) {
        v.soleil.shadow.map?.dispose();
        vider(v.scene);
      }
    },
  };
}

// ─── La boucle ───────────────────────────────────────────────────────────────

let image = 0;
let avant = 0;
const point = new T.Vector3();

function lancer() {
  if (!image) image = requestAnimationFrame(boucle);
}

function toutReveiller() {
  for (const v of VUES) v.reveiller();
}

/** Cette vue a-t-elle une image à dessiner maintenant ? `null` : pas encore prête. */
function doitDessiner(v) {
  if (!v.ecran || !v.scene || !v.w) return false;
  // Pendant un défilement, l'image suivante appartient au doigt : l'objet se
  // fige, et surtout la PREMIÈRE image attend. C'est elle qui bloquait la page
  // plus d'une demi-seconde, le temps que la carte graphique finisse ses ombres.
  // La boucle tourne à vide et reprend dès que la page s'arrête.
  if (defilementEnCours() && !v.prise) return null;
  if (!v.prete()) return null;
  if (v.calme) return --v.force >= 0;
  if (v.o.repos) return --v.force >= 0 || v.actif > 0 || v.prise || Math.abs(v.vitesse) > 0.0008 || Math.abs(v.lacet) > 0.004;
  return --v.force >= 0 || eveille(v);
}

function boucle(maintenant) {
  image = 0;
  let tenu = false;
  for (const v of VUES) tenu ||= v.prise;
  if (!imageDue(maintenant - avant, tenu)) {
    lancer();
    return;
  }
  const dt = Math.min(0.05, (maintenant - avant) / 1000 || 0.016);
  avant = maintenant;
  const calme = immobile();
  const discret = estDiscret();
  let encore = false;
  for (const v of VUES) {
    v.calme = calme;
    v.discret = discret;
    try {
      const aDessiner = doitDessiner(v);
      // `null` : la carte graphique compile encore, on reviendra voir.
      if (aDessiner !== false) encore = true;
      if (aDessiner) dessiner(v, dt);
    } catch (e) {
      v.tomber(e);
    }
  }
  if (encore) lancer();
}

/** Première hauteur, sous `y`, où l'étiquette ne recouvre aucune de celles déjà posées. */
function libre(posees, x, y, l) {
  let place = y;
  for (let essai = 0; essai < posees.length; essai++) {
    const gene = posees.find(
      (p) => Math.abs(p.x - x) < p.l.demi + l.demi + 4 && place < p.y + p.l.haut && place + l.haut > p.y
    );
    if (!gene) break;
    place = gene.y + gene.l.haut + 1;
  }
  return place;
}

function dessiner(v, dt) {
  if (!v.calme) v.t += dt;
  v.actif = Math.max(0, v.actif - dt);
  v.eveil = Math.max(0, v.eveil - dt);
  if (!v.prise) {
    // Sans animation, l'objet lâché reprend sa pose d'un coup au lieu de se figer en route.
    v.vitesse = v.calme ? 0 : v.vitesse * 0.94;
    v.lacet += v.vitesse;
    if (!v.o.libre) v.lacet *= v.calme ? 0 : 1 - Math.min(1, dt * 1.6);
  }
  if (v.but != null) {
    const d = ((((v.but - v.lacet + PI) % TOUR) + TOUR) % TOUR) - PI;
    v.lacet += v.calme ? d : d * Math.min(1, dt * 3.5);
    if (Math.abs(d) < 0.004) v.but = null;
  }
  v.groupe.rotation.y =
    (v.o.lacet || 0) + v.lacet + (v.o.berce && !v.calme ? Math.sin(v.t * 0.6) * v.o.berce : 0);
  const k = v.calme ? 1 : Math.min(1, dt * 5);
  v.image(v.t, dt, k);

  if (v.pw > largeur || v.ph > hauteur) {
    largeur = Math.max(largeur, v.pw);
    hauteur = Math.max(hauteur, v.ph);
    rendu.setSize(largeur, hauteur, false);
  }
  rendu.setViewport(0, hauteur - v.ph, v.pw, v.ph);
  rendu.setScissor(0, hauteur - v.ph, v.pw, v.ph);
  rendu.render(v.scene, v.camera);
  v.pinceau.clearRect(0, 0, v.pw, v.ph);
  v.pinceau.drawImage(rendu.domElement, 0, 0, v.pw, v.ph, 0, 0, v.pw, v.ph);

  const posees = [];
  for (const l of v.etiquettes) {
    l.repere.getWorldPosition(point);
    const vue = l.visible ? l.visible(point) : true;
    point.project(v.camera);
    // Ce qui est loin hors du cadre n'a plus d'étiquette : elles s'empileraient au bord.
    l.e.style.opacity = vue && Math.abs(point.x) < 1.2 ? 1 : 0;
    // Une étiquette proche du bord reste entière dans le cadre.
    if (l.demi == null) {
      l.demi = l.e.offsetWidth / 2;
      l.haut = l.e.offsetHeight;
    }
    const x = Math.max(l.demi, Math.min(v.w - l.demi, ((point.x + 1) / 2) * v.w));
    const y = Math.min(v.h - l.haut, ((1 - point.y) / 2) * v.h - (l.dessous ? 0 : l.haut));
    if (v.o.ecarter) {
      l.ecart += (libre(posees, x, y, l) - y - l.ecart) * k;
      posees.push({ x, y: y + l.ecart, l });
    }
    l.e.style.transform = `translate(${x}px,${y + l.ecart}px) translate(-50%,0)`;
  }
  v.premiereImage?.();
}
